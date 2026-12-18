import { describe, expect, it } from 'vitest';
import { carnetRoutes } from '@/one/carnet.server';
import type { Business } from '@/one/types';

type Row = Record<string, unknown>;
/** Minimal in-memory stand-in for the service client: only the calls the carnet route makes, with the table's unique rules. */
function fakeDb(opts: { staff?: boolean; raceOnce?: boolean } = {}) {
  const rows: Row[] = []; let raced = !opts.raceOnce;
  const db = {
    rows,
    rpc: async () => ({ data: opts.staff ?? true, error: null }),
    from: (table: string) => {
      const f: Row = {}; let inserted: Row | null = null; let desc = false;
      const chain = {
        select: () => chain, limit: () => chain, order: (_k: string, o?: { ascending?: boolean }) => { desc = o?.ascending === false; return chain; },
        eq: (k: string, v: unknown) => { f[k] = v; return chain; },
        range: async (a: number, b: number) => ({ data: table === 'carnet_ops' ? rows.filter(r => Object.entries(f).every(([k, v]) => r[k] === v)).slice(a, b + 1) : [], error: null }),
        maybeSingle: async () => { const hit = rows.filter(r => Object.entries(f).every(([k, v]) => r[k] === v)); return { data: (desc ? [...hit].sort((x, y) => Number(y['seq']) - Number(x['seq'])) : hit)[0] ?? null, error: null }; },
        insert: (row: Row) => { inserted = row; return chain; },
        single: async () => {
          const row = inserted as Row;
          // Simulates another device taking the same rank between the read and the write.
          if (!raced) { raced = true; rows.push({ ...row, id: 'other', client_ref: 'other-device', kind: 'OWNER_IN', amount: 1000, account: 'CASH', to_account: null, received: {}, allocations: [], cancels_id: null, expected: null, recorded_at: '' }); }
          if (rows.some(r => r['business_id'] === row['business_id'] && (r['seq'] === row['seq'] || r['client_ref'] === row['client_ref']))) return { data: null, error: { code: '23505' } };
          const saved = { ...row, id: `id${rows.length + 1}`, recorded_at: '2026-12-18T10:00:00Z' }; rows.push(saved);
          return { data: saved, error: null };
        },
      };
      return chain;
    },
  };
  return db;
}
const TODAY = new Date().toISOString().slice(0, 10);
const business = (role: Business['role'] = 'OWNER') => ({ id: 'b1', name: 'Awa Couture', legalForm: 'EI', country: 'CI', activity: '', city: '', status: 'ACTIVE', role }) as Business;
function ctxFor(db: ReturnType<typeof fakeDb>) {
  return { db, actor: { id: 'u1', name: 'Awa' }, q: async (p: PromiseLike<{ data: unknown }>) => (await p).data } as never;
}
const post = (db: ReturnType<typeof fakeDb>, body: Row, b = business()) => carnetRoutes(ctxFor(db), b, 'POST', ['businesses', 'b1', 'carnet'], body) as Promise<Row & { state: { balances: Record<string, number>; totalDue: number }; replayed: boolean; op: { id: string; seq: number } }>;
const sale = { clientRef: 'A7-000001', kind: 'SALE', opDate: TODAY, amount: 85000, received: { CASH: 60000 }, customer: 'C2' };

describe('carnet — route serveur', () => {
  it('API-01 : vente à crédit partiel enregistrée, reste dû 25 000 ; sans client → 422 avec le champ', async () => {
    const db = fakeDb();
    const r = await post(db, sale);
    expect(r.replayed).toBe(false);
    expect(r.state.totalDue).toBe(25000);
    expect(db.rows[0]).toMatchObject({ currency: 'XOF', seq: 1, author_id: 'u1' });
    await expect(post(db, { ...sale, clientRef: 'A8-000001', customer: '' })).rejects.toMatchObject({ status: 422, details: { field: 'customer' } });
    expect(db.rows).toHaveLength(1);
  });
  it('API-02 : même clé et mêmes données rendent la vente existante ; montant modifié avec la même clé → 409 sans écriture', async () => {
    const db = fakeDb();
    const first = await post(db, sale);
    for (let i = 0; i < 3; i++) { const again = await post(db, sale); expect(again.replayed).toBe(true); expect(again.op.id).toBe(first.op.id); }
    expect(db.rows).toHaveLength(1);
    await expect(post(db, { ...sale, amount: 86000 })).rejects.toMatchObject({ status: 409, code: 'REPLAY_CONFLICT' });
    expect(db.rows).toHaveLength(1);
  });
  it('deux écritures simultanées : la seconde relit le carnet et prend le rang suivant, sans doublon', async () => {
    const db = fakeDb({ raceOnce: true });
    const r = await post(db, sale);
    expect(r.op.seq).toBe(2);
    expect(db.rows.map(x => x['seq'])).toEqual([1, 2]);
    expect(r.state.balances['CASH']).toBe(61000);
  });
  it('seul le dirigeant écrit ; un membre lit', async () => {
    const db = fakeDb();
    await expect(post(db, sale, business('ASSISTANT'))).rejects.toMatchObject({ status: 403 });
    const view = await carnetRoutes(ctxFor(db), business('ASSISTANT'), 'GET', ['businesses', 'b1', 'carnet'], undefined) as { canWrite: boolean; total: number };
    expect(view).toMatchObject({ canWrite: false, total: 0 });
  });
});
