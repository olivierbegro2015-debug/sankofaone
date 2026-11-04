import { describe, expect, it } from 'vitest';
import { contractError, KORA_TEMPLATES } from '../one/kora';
import { generateKoraContract } from '../one/documents.server';
import { validateData } from '../one/engine.server';

describe('contract automation', () => {
  it('provides common categories and a personalized contract option', () => {
    expect(KORA_TEMPLATES.map(t => t.id)).toEqual(expect.arrayContaining(['SERVICES', 'LEASE', 'EMPLOYMENT', 'NDA', 'SALE', 'SUBCONTRACT', 'DISTRIBUTION', 'AGENCY', 'EQUIPMENT_LEASE', 'LOAN', 'PARTNERSHIP', 'MANDATE', 'CUSTOM']));
  });
  it('rejects negative prices server-side', () => {
    expect(() => validateData('contracts', { template: 'SERVICES', price: -1 })).toThrow();
  });
  it('rejects impossible dates', () => {
    expect(contractError({ template: 'SERVICES', startDate: '2026-02-31' })).not.toBe('');
  });
  it('rejects unknown template IDs', () => {
    expect(() => validateData('contracts', { template: 'FAKE' })).toThrow();
  });
  it.each(KORA_TEMPLATES)('generates $id as an immutable PDF with all required fields', async t => {
    const data: Record<string, unknown> = { template: t.id };
    for (const f of t.fields) data[f.key] = f.type === 'number' ? 1000 : f.type === 'date' ? '2026-11-04' : f.key === 'contractType' ? 'CDI' : 'TEST contract value';
    expect(contractError(data, true)).toBe('');
    let bytes: Uint8Array | undefined;
    let row: Record<string, unknown> | undefined;
    const chain: any = { select: () => chain, eq: () => chain, order: () => chain, limit: () => chain, maybeSingle: async () => ({ data: null }), insert: async (r: Record<string, unknown>) => { row = r; return { error: null }; } };
    const db: any = { from: () => chain, storage: { from: () => ({ upload: async (_path: string, b: Uint8Array) => { bytes = b; return { error: null }; } }) } };
    await generateKoraContract(db, { id: 'b', name: 'TEST', country: 'CI', city: 'Abidjan', legalForm: 'SARL', activity: 'Conseil' } as never, { title: 'TEST', data } as never);
    expect(row?.['category']).toBe('Contrats'); expect(bytes?.length).toBeGreaterThan(1000);
  });
});