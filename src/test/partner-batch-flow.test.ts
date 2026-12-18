// V5.1 lot 2 — partner batch and already-registered company flows through the real engine, on an in-memory database.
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
        or: (expr: string) => { const alts = expr.split(',').map(e => /^data->>(\w+)\.eq\.(.*)$/.exec(e)); filters.push(r => alts.some(m => m && r.data?.[m[1]!] === m[2])); return query; },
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
beforeEach(() => {
  tables = { partner_applications: [{ user_id: 'p1', status: 'APPROVED', country: 'CI', organization: 'Coopérative test', profession: 'cabinet_gestion' }], partner_batches: [], partner_batch_items: [], businesses: [], memberships: [], records: [], audit: [], notifications: [], documents: [], admin_scopes: [{ user_id: 'admin', scope: 'ALL' }], funnel_events: [], partner_contracts: [{ id: 'c1', user_id: 'p1', kind: 'COUNTERSIGNED' }] };
});

describe('partner batch (B2B2C)', () => {
  it('invites, links the entrepreneur’s own business to the partner, and shows the partner progress only', async () => {
    const p = createEngine(database(false) as never, partner);
    const u = createEngine(database(false) as never, entrepreneur);
    await expect(p.handle('POST', '/v2/partner/batches', { label: 'Lot test', billing: 'PARTNER', items: [{ firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING', mandateConfirmed: true }] })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    // V6.3 C-01 : no partner-paid batch before the agreement is countersigned.
    tables['partner_contracts'] = [];
    await expect(p.handle('POST', '/v2/partner/batches', { label: 'Lot test', billing: 'PARTNER', conventionReference: 'CONV-TEST', items: [{ firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING', mandateConfirmed: true }] })).rejects.toMatchObject({ code: 'CONVENTION_REQUIRED' });
    tables['partner_contracts'] = [{ id: 'c1', user_id: 'p1', kind: 'COUNTERSIGNED' }];
    const created = await p.handle('POST', '/v2/partner/batches', { label: 'Lot test', billing: 'PARTNER', conventionReference: 'CONV-TEST', items: [{ firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING', mandateConfirmed: true }] }) as any;
    const token = created.links[0].token as string;
    expect(tables['partner_batch_items']![0].token_hash).toBe(await sha(token));
    expect(JSON.stringify(tables['partner_batch_items'])).not.toContain(token); // only the hash is stored
    await expect(p.handle('POST', '/v2/partner-invite/accept', { token })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    const accepted = await u.handle('POST', '/v2/partner-invite/accept', { token }) as any;
    expect(accepted).toMatchObject({ intent: 'ALREADY_OPERATING', country: 'CI' });
    const intake = { correlationId: '3f2b8c1e-4d5a-4b6c-9d7e-1a2b3c4d5e6f', batchItem: accepted.itemId, channel: 'web' };
    await expect(u.handle('POST', '/v2/businesses', { name: 'Atelier Awa', legalForm: 'EI', country: 'SN', activity: 'Couture', city: 'Abidjan', intake })).rejects.toMatchObject({ code: 'COUNTRY_MISMATCH' });
    const biz = await u.handle('POST', '/v2/businesses', { name: 'Atelier Awa', legalForm: 'EI', country: 'CI', activity: 'Couture', city: 'Abidjan', intake }) as any;
    const row = tables['businesses']!.find(b => b.id === biz.id)!;
    expect(row).toMatchObject({ referrer_partner_id: 'p1', onboarding_channel: 'partner', initial_intent: 'ALREADY_OPERATING' });
    expect(tables['partner_batch_items']![0]).toMatchObject({ status: 'LINKED', business_id: biz.id });
    expect(tables['memberships']!.filter(m => m.business_id === biz.id).map(m => m.user_id)).toEqual(['u1']); // no partner access to the vault
    const batches = await p.handle('GET', '/v2/partner/batches', undefined) as any[];
    expect(batches[0].items[0]).toEqual({ id: accepted.itemId, firstName: 'Awa', activity: 'Couture', city: 'Abidjan', intent: 'ALREADY_OPERATING', stage: 'ACCOUNT', stageLabel: 'Compte créé' });
    await expect(createEngine(database(false) as never, { id: 'u2', name: 'Other', email: 'o@example.com' }).handle('POST', '/v2/partner-invite/accept', { token })).rejects.toMatchObject({ status: 404 });
  });
});

describe('already registered company', () => {
  it('goes from the client’s certificate to a staff-verified official proof, never through internal approval', async () => {
    const bid = '11111111-1111-4111-8111-111111111111', doc = '22222222-2222-4222-8222-222222222222';
    tables['businesses']!.push({ id: bid, name: 'TEST SARL', country: 'CI', legal_form: 'SARL', activity: 'Commerce', city: 'Abidjan', initial_intent: 'ALREADY_REGISTERED' });
    tables['memberships']!.push({ user_id: 'u1', business_id: bid, role: 'OWNER' });
    tables['documents']!.push({ id: doc, business_id: bid, category: 'Entreprise', checksum: await sha(content), storage_path: doc, name: 'RCCM test.pdf' });
    const u = createEngine(database(false) as never, entrepreneur);
    const staff = createEngine(database(true) as never, staffActor);
    const claim = await u.handle('POST', `/v2/businesses/${bid}/registration-claim`, { reference: 'CI-ABJ-TEST-B-1', documentId: doc }) as any;
    expect(claim).toMatchObject({ status: 'IN_REVIEW', data: { origin: 'EXISTING_REGISTRATION', claimedReference: 'CI-ABJ-TEST-B-1' } });
    await expect(u.handle('POST', `/v2/businesses/${bid}/registration-claim`, { reference: 'CI-ABJ-TEST-B-1', documentId: doc })).rejects.toMatchObject({ code: 'INVALID_CLAIM' });
    await expect(staff.handle('POST', '/v2/admin/review', { businessId: bid, kind: 'formalizations', id: claim.id, action: 'APPROVED', note: 'x', source: 'https://example.org' })).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    const proof = { businessId: bid, id: claim.id, action: 'OFFICIAL_PROOF_RECORDED', documentId: doc, reference: 'CI-ABJ-TEST-B-1', date: '2026-11-01', authority: 'Greffe test', note: 'TEST contrôle fictif', source: 'https://example.org/registre' };
    await expect(staff.handle('POST', '/v2/admin/dossier', proof)).rejects.toMatchObject({ code: 'INVALID_EVIDENCE' });
    const done = await staff.handle('POST', '/v2/admin/dossier', { ...proof, authenticityConfirmed: true }) as any;
    expect(done.status).toBe('OFFICIAL_PROOF_RECORDED');
  });
});
