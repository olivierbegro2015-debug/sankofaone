import { describe, expect, it, vi } from 'vitest';
import { carnetRoutes } from '@/one/carnet.server';
import type { Business } from '@/one/types';

type Row = Record<string, unknown>;
/** Minimal in-memory stand-in for the service client: only the calls the carnet route makes, with the table's unique rules. */
function fakeDb(opts: { staff?: boolean; raceOnce?: boolean } = {}) {
  const rows: Row[] = []; const photos: Row[] = []; const files = new Map<string, Uint8Array>(); let raced = !opts.raceOnce;
  const db = {
    rows, photos, files,
    storage: { from: () => ({
      upload: async (path: string, bytes: Uint8Array) => { files.set(path, bytes); return { error: null }; },
      download: async (path: string) => { const b = files.get(path); return b ? { data: { arrayBuffer: async () => b.slice().buffer }, error: null } : { data: null, error: { message: 'missing' } }; },
      remove: async (paths: string[]) => { paths.forEach(x => files.delete(x)); return { error: null }; },
    }) },
    rpc: async () => ({ data: opts.staff ?? true, error: null }),
    from: (table: string) => {
      const f: Row = {}; let inserted: Row | null = null; let desc = false;
      const src = table === 'carnet_photos' ? photos : table === 'carnet_ops' ? rows : [];
      const hits = () => src.filter(r => Object.entries(f).every(([k, v]) => r[k] === v));
      const chain = {
        select: () => chain, gte: () => chain, limit: () => (table === 'carnet_photos' ? Object.assign(Promise.resolve({ data: hits(), error: null }), chain) : chain), order: (_k: string, o?: { ascending?: boolean }) => { desc = o?.ascending === false; return chain; },
        eq: (k: string, v: unknown) => { f[k] = v; return chain; },
        range: async (a: number, b: number) => ({ data: hits().slice(a, b + 1), error: null }),
        maybeSingle: async () => { const hit = hits(); return { data: (desc ? [...hit].sort((x, y) => Number(y['seq']) - Number(x['seq'])) : hit)[0] ?? null, error: null }; },
        insert: (row: Row) => { inserted = row; return chain; },
        single: async () => {
          const row = inserted as Row;
          if (table === 'carnet_photos') {
            if (photos.some(r => r['client_ref'] === row['client_ref'] || (r['op_id'] === row['op_id'] && r['checksum'] === row['checksum']))) return { data: null, error: { code: '23505' } };
            const saved = { ...row, recorded_at: '2026-12-18T10:00:00Z' }; photos.push(saved); return { data: saved, error: null };
          }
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
  it('photo jointe : enregistrée une fois, relue à l’identique, visible sur l’opération ; trois photos au plus', async () => {
    const db = fakeDb();
    const { op } = await post(db, sale);
    const jpeg = (n: number) => btoa(String.fromCharCode(255, 216, 255, 224, n, 1));
    const photo = (ref: string, n = 1, extra: Row = {}) => carnetRoutes(ctxFor(db), business(), 'POST', ['businesses', 'b1', 'carnet', 'photos'], { clientRef: ref, opId: op.id, docType: 'RECEIPT', mimeType: 'image/jpeg', contentBase64: jpeg(n), ...extra }) as Promise<{ photo: { id: string; docType: string }; replayed: boolean }>;
    const first = await photo('P1-000001');
    expect(first).toMatchObject({ replayed: false, photo: { docType: 'RECEIPT' } });
    // Double envoi, puis même image sous une autre référence : toujours une seule photo.
    expect((await photo('P1-000001')).replayed).toBe(true);
    expect((await photo('P1-000002')).photo.id).toBe(first.photo.id);
    expect(db.photos).toHaveLength(1);
    await expect(photo('P1-000001', 9)).rejects.toMatchObject({ status: 409 });
    const back = await carnetRoutes(ctxFor(db), business('ASSISTANT'), 'GET', ['businesses', 'b1', 'carnet', 'photos', first.photo.id], undefined) as { mimeType: string; contentBase64: string };
    expect(back).toMatchObject({ mimeType: 'image/jpeg', contentBase64: jpeg(1) });
    const view = await carnetRoutes(ctxFor(db), business(), 'GET', ['businesses', 'b1', 'carnet'], undefined) as { ops: { photos: { id: string }[] }[] };
    expect(view.ops[0]?.photos.map(p => p.id)).toEqual([first.photo.id]);
    await photo('P2-000001', 2); await photo('P3-000001', 3);
    await expect(photo('P4-000001', 4)).rejects.toMatchObject({ status: 422, code: 'TOO_MANY' });
  });
  it('photo jointe : refus d’un faux fichier, d’une opération inconnue et d’un membre qui n’est pas le dirigeant', async () => {
    const db = fakeDb();
    const { op } = await post(db, sale);
    const send = (body: Row, b = business()) => carnetRoutes(ctxFor(db), b, 'POST', ['businesses', 'b1', 'carnet', 'photos'], { clientRef: 'P9-000001', opId: op.id, docType: 'ID_CARD', mimeType: 'image/jpeg', contentBase64: btoa(String.fromCharCode(255, 216, 255, 1)), ...body });
    await expect(send({ contentBase64: btoa('%PDF-1.7') })).rejects.toMatchObject({ status: 422, code: 'INVALID_FILE' });
    await expect(send({ opId: 'unknown' })).rejects.toMatchObject({ status: 422, details: { field: 'opId' } });
    await expect(send({ docType: 'SELFIE' })).rejects.toMatchObject({ status: 422, details: { field: 'docType' } });
    await expect(send({}, business('ASSISTANT'))).rejects.toMatchObject({ status: 403 });
    await expect(carnetRoutes(ctxFor(db), business(), 'GET', ['businesses', 'b1', 'carnet', 'photos', 'nope'], undefined)).rejects.toMatchObject({ status: 404 });
    expect(db.photos).toHaveLength(0); expect(db.files.size).toBe(0);
  });
  it('caissier : renvoyer le lendemain une opération déjà écrite la confirme sans rien écrire ; une autre reste refusée', async () => {
    const db = fakeDb({ staff: true });
    const cashier = business('CASHIER');
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-28T15:00:00Z'));
      const late = { ...sale, opDate: '2026-12-28' };
      await post(db, late, cashier);
      vi.setSystemTime(new Date('2026-12-29T09:00:00Z'));
      const again = await post(db, late, cashier);
      expect(again.replayed).toBe(true);
      expect(db.rows).toHaveLength(1);
      await expect(post(db, { ...late, amount: 90000 }, cashier)).rejects.toMatchObject({ status: 403, code: 'CASHIER_LIMITED' });
      await expect(post(db, { ...late, clientRef: 'B1-000001' }, cashier)).rejects.toMatchObject({ status: 403, code: 'CASHIER_LIMITED' });
      expect(db.rows).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });
  it('IAM-01 caissier : écrit vente, dépense, règlement et clôture du jour ; ne peut ni annuler, ni rouvrir, ni toucher la banque, ni écrire un autre jour', async () => {
    const db = fakeDb({ staff: true });
    const cashier = business('CASHIER');
    const r = await post(db, sale, cashier);
    expect(r.replayed).toBe(false);
    expect(r['cashier']).toBe(true);
    expect(r['canWrite']).toBe(true);
    expect(db.rows[0]).toMatchObject({ kind: 'SALE', author_id: 'u1' });
    await post(db, { clientRef: 'K1-000001', kind: 'EXPENSE', opDate: TODAY, amount: 2000, account: 'CASH' }, cashier);
    await post(db, { clientRef: 'K1-000002', kind: 'SETTLEMENT', opDate: TODAY, amount: 10000, account: 'MOBILE', customer: 'C2' }, cashier);
    const before = db.rows.length;
    await expect(post(db, { clientRef: 'K2-000001', kind: 'CANCEL', opDate: TODAY, amount: 0, cancelsId: 'id1', reason: 'erreur de saisie' }, cashier)).rejects.toMatchObject({ status: 403, code: 'CASHIER_LIMITED' });
    for (const kind of ['OPENING', 'OWNER_IN', 'OWNER_OUT']) await expect(post(db, { clientRef: `K3-${kind}`.padEnd(10, '0'), kind, opDate: TODAY, amount: 500, account: 'CASH' }, cashier)).rejects.toMatchObject({ status: 403, code: 'CASHIER_LIMITED' });
    await expect(post(db, { clientRef: 'K4-000001', kind: 'TRANSFER', opDate: TODAY, amount: 500, account: 'CASH', toAccount: 'MOBILE' }, cashier)).rejects.toMatchObject({ status: 403 });
    await expect(post(db, { clientRef: 'K5-000001', kind: 'EXPENSE', opDate: TODAY, amount: 500, account: 'BANK' }, cashier)).rejects.toMatchObject({ status: 403, details: { field: 'account' } });
    await expect(post(db, { ...sale, clientRef: 'K6-000001', received: { BANK: 85000 } }, cashier)).rejects.toMatchObject({ status: 403, details: { field: 'received' } });
    await expect(post(db, { ...sale, clientRef: 'K7-000001', opDate: '2026-01-05' }, cashier)).rejects.toMatchObject({ status: 403, details: { field: 'opDate' } });
    expect(db.rows.length).toBe(before);
    const closed = await post(db, { clientRef: 'K8-000001', kind: 'CLOSE', opDate: TODAY, amount: 58000 }, cashier);
    expect(closed.op).toBeTruthy();
    // Sa journée clôturée : il ne la rouvre pas, le dirigeant oui.
    await expect(post(db, { clientRef: 'K9-000001', kind: 'CANCEL', opDate: TODAY, amount: 0, cancelsId: closed.op.id, reason: 'je veux rouvrir' }, cashier)).rejects.toMatchObject({ status: 403 });
    await expect(post(db, { clientRef: 'K9-000002', kind: 'CANCEL', opDate: TODAY, amount: 0, cancelsId: closed.op.id, reason: 'recompte demandé' })).resolves.toMatchObject({ replayed: false });
  });
  it('IAM-01 caissier : ne voit que les lignes du jour, sans solde de banque ni photo ; les photos lui sont refusées', async () => {
    const db = fakeDb({ staff: true });
    db.rows.push({ id: 'old', business_id: 'b1', seq: 1, client_ref: 'old-000001', kind: 'OPENING', op_date: '2026-01-02', currency: 'XOF', amount: 900000, received: {}, account: 'BANK', to_account: null, customer: '', allocations: [], label: '', reason: '', cancels_id: null, expected: null, author_name: 'Awa', recorded_at: '2026-01-02T08:00:00Z' });
    await post(db, sale);
    const seen = await carnetRoutes(ctxFor(db), business('CASHIER'), 'GET', ['businesses', 'b1', 'carnet'], undefined) as { ops: { opDate: string; photos?: unknown }[]; state: { balances: Record<string, number>; totalDue: number }; cashier: boolean };
    expect(seen.cashier).toBe(true);
    expect(seen.ops.map(o => o.opDate)).toEqual([TODAY]);
    expect(seen.ops[0]?.photos).toBeUndefined();
    expect(seen.state.balances).toMatchObject({ CASH: 60000, BANK: 0 });
    expect(seen.state.totalDue).toBe(25000);
    const owner = await carnetRoutes(ctxFor(db), business(), 'GET', ['businesses', 'b1', 'carnet'], undefined) as { ops: unknown[]; state: { balances: Record<string, number> }; cashier?: boolean };
    expect(owner.cashier).toBeUndefined();
    expect(owner.state.balances['BANK']).toBe(900000);
    await expect(carnetRoutes(ctxFor(db), business('CASHIER'), 'GET', ['businesses', 'b1', 'carnet', 'photos', 'p1'], undefined)).rejects.toMatchObject({ status: 403 });
    await expect(carnetRoutes(ctxFor(db), business('CASHIER'), 'POST', ['businesses', 'b1', 'carnet', 'photos'], {})).rejects.toMatchObject({ status: 403 });
  });
});
