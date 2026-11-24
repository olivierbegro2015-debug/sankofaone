// CDC e-Entreprenant — entreprenant flow through the real engine, on an in-memory database (T01, T02, T03, T09, T10, T11, T14, T17).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, sha } from '../one/engine.server';

vi.mock('../one/fiscal.server', () => ({ syncBusinessFiscal: vi.fn(async () => undefined) }));
let tables: Record<string, any[]>;
const content = new TextEncoder().encode('TEST ONLY - fictional certificate');
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => content.buffer }, error: null }) }) },
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let update: any, inserted: any, upserted = false;
      const query: any = {
        select: () => query, order: () => query, limit: () => query, gte: (k: string, v: any) => { filters.push(r => r[k] >= v); return query; },
        eq: (k: string, v: unknown) => { filters.push(r => k.includes('.') ? r[k.split('.')[0]!]?.[k.split('.')[1]!] === v : r[k] === v); return query; },
        neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return query; },
        in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return query; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return query; },
        insert: (rows: any) => { inserted = (Array.isArray(rows) ? rows : [rows]).map(r => ({ id: r.id ?? crypto.randomUUID(), created_at: new Date().toISOString(), ...(table === 'partner_batch_items' ? { status: 'INVITED' } : {}), ...r })); return query; },
        upsert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; upserted = true; return query; },
        update: (value: any) => { update = value; return query; },
        single: async () => ({ data: run()[0], error: null }),
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (value: unknown) => void) => Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      const join = (row: any) => table === 'partner_batch_items' ? { ...row, partner_batches: tables['partner_batches']!.find(b => b.id === row.batch_id) } : table === 'memberships' ? { ...row, businesses: tables['businesses']!.find(b => b.id === row.business_id) } : row;
      function run() {
        tables[table] ??= [];
        if (inserted) { if (table === 'records') inserted.forEach((r: any) => { r.revision = 0; r.updated_at ??= new Date().toISOString(); }); if (!upserted || table !== 'funnel_events') tables[table]!.push(...inserted); const out = inserted; inserted = undefined; return out; }
        const rows = tables[table]!.filter(r => filters.every(f => f(join(r))));
        if (update) rows.forEach(r => Object.assign(r, update));
        return rows.map(join);
      }
      return query;
    },
  };
}
const partner = { id: 'p1', name: 'Coopérative test', email: 'p@example.com' };
const entrepreneur = { id: 'u1', name: 'Awa', email: 'awa@example.com' };
const staffActor = { id: 'admin', name: 'Staff test', email: 's@example.com' };
vi.mock('../one/documents.server', async orig => ({ ...(await orig() as object), generateEntreprenantSummary: vi.fn(async () => 'summary-doc') }));
const user = { id: 'u1', name: 'Awa', email: 'awa@example.com' };
const answers = { country: 'CI', activity: 'Vente de pagnes', solo: 'ALONE', revenue: 2_000_000, regulated: 'NO' };
beforeEach(() => { tables = { businesses: [], memberships: [], records: [], documents: [], partner_applications: [] }; });

describe('déclaration d’entreprenant (mode A)', () => {
  // Lot B1 (24 nov.): in Côte d'Ivoire Sankofa One prepares no entreprenant dossier — redirect to e-Entreprenant only.
  it('Côte d’Ivoire : aucun dossier d’entreprenant préparé, renvoi vers e-Entreprenant', async () => {
    const u = createEngine(database(false) as never, user);
    const body = { name: 'Pagnes Awa', legalForm: 'ENTREPRENANT', country: 'CI', activity: 'Vente de pagnes', city: 'Abidjan' };
    await expect(u.handle('POST', '/v2/businesses', { ...body, entreprenant: answers })).rejects.toMatchObject({ code: 'ENTREPRENANT_REDIRECT_ONLY' });
    expect(tables['records']).toEqual([]);
  });

  it('T03 · activité réglementée : aucun dossier créé non plus', async () => {
    const u = createEngine(database(false) as never, user);
    await expect(u.handle('POST', '/v2/businesses', { name: 'Taxi Awa', legalForm: 'ENTREPRENANT', country: 'CI', activity: 'Taxi', city: 'Abidjan', entreprenant: { ...answers, activity: 'Taxi', regulated: 'YES' } })).rejects.toMatchObject({ code: 'ENTREPRENANT_REDIRECT_ONLY' });
    expect(tables['records']).toEqual([]);
  });
});
