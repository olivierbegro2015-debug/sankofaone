import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { KORA_TEMPLATES, koraMissing, koraTemplate } from '../one/kora';
import { generateKoraContract } from '../one/documents.server';

const business = { id: 'b1', name: 'TEST Atelier', legalForm: 'SARLU', city: 'Abidjan', activity: 'Couture', country: 'CI' } as never;

function mockDb() {
  const saved: { bytes?: Uint8Array; row?: Record<string, unknown> } = {};
  const chain: any = { select: () => chain, eq: () => chain, order: () => chain, limit: () => chain, maybeSingle: async () => ({ data: null }), insert: async (row: Record<string, unknown>) => { saved.row = row; return { error: null }; } };
  return { saved, db: { storage: { from: () => ({ upload: async (_p: string, b: Uint8Array) => { saved.bytes = b; return { error: null }; } }) }, from: () => chain } as never };
}

describe('Kora contracts', () => {
  it('every template cites Ivorian or OHADA references', () => {
    for (const t of KORA_TEMPLATES) expect(t.legal.length).toBeGreaterThan(0);
  });
  it('blocks submission when required fields are empty', () => {
    expect(koraMissing(koraTemplate('NDA')!, { counterparty: 'X' })).toContain('Projet concerné');
  });
  it('lease registration duty is 2.5% of rents', () => {
    const clauses = koraTemplate('LEASE')!.clauses({ business: { name: 'A', legalForm: 'EI', city: 'Abidjan', activity: 'x' }, d: { rent: 100000, durationMonths: 12 } });
    expect(clauses.find(([h]) => h === 'Enregistrement')![1]).toContain('30');
  });
  it('generates a stored PDF in the Contrats category', async () => {
    const { db, saved } = mockDb();
    await generateKoraContract(db, business, { id: 'r1', kind: 'contracts', title: 'TEST bail', status: 'IN_REVIEW', data: { template: 'LEASE', counterparty: 'M. Kouassi', premises: 'Cocody, Riviera 2', rent: 100000, deposit: 200000, startDate: '2026-12-01', durationMonths: 24 } } as never);
    expect(saved.row?.['category']).toBe('Contrats');
    expect(saved.bytes!.length).toBeGreaterThan(1000);
    writeFileSync('/tmp/kora-test.pdf', saved.bytes!);
  });
});

describe('CEPICI pack', () => {
  it('EI gets only the sworn statement; SARLU also gets draft statutes', async () => {
    const { generateCepiciPack } = await import('../one/documents.server');
    const ei = mockDb(); expect((await generateCepiciPack(ei.db, business, { id: 'r', kind: 'formalizations', title: 'T', status: 'IN_REVIEW', data: { legalForm: 'EI', manager: 'A' } } as never)).length).toBe(1);
    const sarl = mockDb(); expect((await generateCepiciPack(sarl.db, business, { id: 'r', kind: 'formalizations', title: 'T', status: 'IN_REVIEW', data: { legalForm: 'SARLU', manager: 'A', capital: 1000000 } } as never)).length).toBe(2);
    writeFileSync('/tmp/statuts.pdf', sarl.saved.bytes!);
  });
});
