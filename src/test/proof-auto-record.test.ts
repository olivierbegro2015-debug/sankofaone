import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha } from '../one/engine.server';

// Fictional OCR answers only: no real certificate is read, and the AI call is replaced by a fixed answer.
const ai = vi.hoisted(() => ({ answer: '' }));
vi.mock('@lovable.dev/ai-gateway', () => ({
  GatewayError: class GatewayError extends Error { httpStatus = 0; },
  generateResponse: vi.fn(async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: ai.answer }] }] })),
}));

const bid = '11111111-1111-4111-8111-111111111111';
const other = '99999999-9999-4999-8999-999999999999';
const rid = '55555555-5555-4555-8555-555555555555';
const docId = '22222222-2222-4222-8222-222222222222';
const content = new TextEncoder().encode('TEST ONLY - fictional certificate, no official value');
const reading = { documentKind: 'RCCM', reference: 'CI-ABJ-03-2026-B13-04821', companyName: 'TEST OCR SARL', legalForm: 'SARL', issueDate: '2026-11-05', authority: 'Tribunal de commerce d’Abidjan', country: 'CI', readable: true, officialMarks: true, tamperSigns: false, specimenSigns: false, confidence: 0.97 };
let tables: Record<string, any[]>;

function database() {
  return {
    rpc: async () => ({ data: false, error: null }),
    storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => content.buffer }, error: null }) }) },
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let update: any; let inserted: any;
      const query: any = {
        select: () => query, order: () => query, limit: () => query, lt: () => query, gte: () => query, is: () => query,
        eq: (key: string, value: unknown) => { filters.push(row => (key.startsWith('data->>') ? row.data?.[key.slice(7)] : row[key]) === value); return query; },
        neq: (key: string, value: unknown) => { filters.push(row => row[key] !== value); return query; },
        in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return query; },
        or: (expr: string) => { const keys = [...expr.matchAll(/data->>(\w+)\.eq\.([^,]+)/g)]; filters.push(row => keys.some(([, k, v]) => row.data?.[k!] === v)); return query; },
        insert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        update: (value: any) => { update = value; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void) => Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      function run() {
        tables[table] ??= [];
        if (inserted) { tables[table].push(...inserted); return inserted; }
        const rows = tables[table].filter(row => filters.every(f => f(row)));
        if (update) rows.forEach(row => Object.assign(row, update));
        return rows;
      }
      return query;
    },
  };
}
const actor = { id: 'owner', name: 'Test owner', email: 'test@example.com' };
const upload = () => createEngine(database() as never, actor).handle('POST', `/v2/businesses/${bid}/formalizations/${rid}/certificate`, { documentId: docId }) as Promise<any>;
const record = () => tables['records']!.find(r => r.id === rid);

beforeEach(async () => {
  const business = { id: bid, name: 'TEST OCR SARL', country: 'CI', legal_form: 'SARL', activity: 'Conseil', city: 'Abidjan' };
  tables = {
    businesses: [business], memberships: [{ user_id: actor.id, business_id: bid, role: 'OWNER', businesses: business }],
    documents: [{ id: docId, business_id: bid, name: 'certificat-test.jpg', category: 'Juridique', mime_type: 'image/jpeg', checksum: await sha(content), storage_path: docId }],
    records: [{ id: rid, business_id: bid, kind: 'formalizations', title: 'TEST création', status: 'DEPOSIT_REPORTED', revision: 0, data: { depositDate: '2026-11-02' }, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-02T00:00:00Z' }],
    audit: [], notifications: [],
  };
});

describe('automatic official proof recording (fictional readings)', () => {
  it('records the proof automatically when every check passes', async () => {
    ai.answer = JSON.stringify(reading);
    const r = await upload();
    expect(r.recorded).toBe(true);
    expect(record().status).toBe('OFFICIAL_PROOF_RECORDED');
    expect(record().data).toMatchObject({ officialReference: reading.reference, officialDate: '2026-11-05', officialDocumentId: docId, officialAuto: true, officialRecordedBy: 'Contrôle automatique SANKOFA ONE (OCR)' });
    expect(record().data.proofSpotCheck).toBe('PENDING');
    expect(tables['notifications']!.map(n => n.title)).toContain('Preuve officielle enregistrée');
  });
  it('keeps a specimen for the team', async () => {
    ai.answer = JSON.stringify({ ...reading, specimenSigns: true });
    const r = await upload();
    expect(r.recorded).toBe(false);
    expect(record().status).toBe('DEPOSIT_REPORTED');
    expect(record().data.proofScan.checks.filter((c: any) => !c.ok).map((c: any) => c.key)).toEqual(['specimen']);
    expect(tables['notifications']!.map(n => n.title)).toContain('Pièce reçue');
  });
  it('keeps for the team a number already recorded for another company', async () => {
    ai.answer = JSON.stringify(reading);
    tables['records']!.push({ id: 'x', business_id: other, kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED', revision: 0, data: { officialReferenceKey: 'CI:CIABJ032026B1304821' } });
    const key = (await import('../one/v52/existingCompany')).referenceKey('CI', reading.reference);
    tables['records']!.at(-1)!.data.officialReferenceKey = key;
    const r = await upload();
    expect(r.recorded).toBe(false);
    expect(record().data.proofScan.checks.find((c: any) => c.key === 'unique').ok).toBe(false);
  });
  it('keeps for the team a different company name', async () => {
    ai.answer = JSON.stringify({ ...reading, companyName: 'AUTRE SOCIETE SARL' });
    expect((await upload()).recorded).toBe(false);
    expect(record().status).toBe('DEPOSIT_REPORTED');
  });
  it('keeps the dossier unchanged and logs the real AI status when the AI service is busy', async () => {
    const gateway = await import('@lovable.dev/ai-gateway');
    const MockGatewayError = gateway.GatewayError as unknown as new (message: string) => Error; // the mock above is concrete
    const busy = Object.assign(new MockGatewayError('busy'), { httpStatus: 429 });
    vi.mocked(gateway.generateResponse).mockRejectedValueOnce(busy);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await upload();
    expect(r).toMatchObject({ scan: null, recorded: false });
    expect(record().status).toBe('DEPOSIT_REPORTED');
    // The AI status is read correctly (it used to fail with "GatewayError is not defined").
    expect(log).toHaveBeenCalledWith('proof ocr', 429, 'busy');
    expect(log).toHaveBeenCalledWith('proof scan', 'Lecture automatique indisponible pour le moment.');
    log.mockRestore();
  });
});
