// Lot A : abonnement lu par le serveur pour UNE entreprise (REC-04) et interrupteurs réservés aux administrateurs globaux.
import { beforeEach, describe, expect, it } from 'vitest';
import { createEngine } from '../one/engine.server';
import { forgetSwitches } from '../one/switches.server';

let tables: Record<string, any[]>;
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const DAY = 864e5;
const ago = (d: number) => new Date(Date.now() - d * DAY).toISOString();
function database(admin: boolean) {
  return {
    rpc: async () => ({ data: admin, error: null }),
    from(table: string) {
      const filters: ((row: any) => boolean)[] = [];
      let inserted: any[] | undefined, embed = false;
      const query: any = {
        select: (cols = '*') => { embed = String(cols).includes('businesses('); return query; }, order: () => query, limit: () => query, range: () => query,
        eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return query; },
        in: (k: string, vs: unknown[]) => { filters.push(r => vs.includes(r[k])); return query; },
        insert: (rows: any) => { inserted = Array.isArray(rows) ? rows : [rows]; return query; },
        upsert: (rows: any) => { const list = Array.isArray(rows) ? rows : [rows]; for (const x of list) { tables[table] = (tables[table] ?? []).filter(y => y.key !== x.key); tables[table]!.push(x); } return query; },
        maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
        single: async () => ({ data: run().data[0], error: null }),
        then: (resolve: (v: unknown) => void) => Promise.resolve(run()).then(resolve),
      };
      function run() {
        tables[table] ??= [];
        if (inserted) { tables[table]!.push(...inserted); const data = inserted; inserted = undefined; return { data, error: null }; }
        const data = tables[table]!.filter(r => filters.every(f => f(r)));
        return { data: embed ? data.map(r => ({ ...r, businesses: tables['businesses']!.find(b => b.id === r.business_id) })) : data, error: null };
      }
      return query;
    },
  };
}
const owner = createEngine(database(false) as never, { id: 'u1', name: 'Awa', email: 'awa@example.com' });
beforeEach(() => {
  forgetSwitches();
  tables = {
    businesses: [{ id: A, name: 'AWA SARL', country: 'CI', legal_form: 'SARL' }, { id: B, name: 'AWA BIS', country: 'CI', legal_form: 'SARL' }],
    memberships: [{ user_id: 'u1', business_id: A, role: 'OWNER' }, { user_id: 'u1', business_id: B, role: 'OWNER' }],
    payments: [
      { business_id: A, product: 'PME', status: 'PAID', amount: 15000, created_at: ago(20), paid_at: ago(20) },
      { business_id: A, product: 'PME', status: 'PAID', amount: 15000, created_at: ago(2), paid_at: ago(2) },
      { business_id: B, product: 'TPE', status: 'PENDING', amount: 5000, created_at: ago(1), paid_at: null },
    ],
    feature_switches: [], feature_switch_events: [], admin_scopes: [], audit: [], records: [], documents: [],
  };
});

describe('abonnement par entreprise (REC-04)', () => {
  it('l’entreprise A payée a ses jours cumulés ; B, avec un paiement en attente, n’a aucun droit', async () => {
    const a = await owner.handle('GET', `/v2/businesses/${A}/subscription`, {}) as any;
    expect(a.plan).toBe('PME');
    expect(a.daysLeft).toBe(40);
    expect(a.businessName).toBe('AWA SARL');
    const b = await owner.handle('GET', `/v2/businesses/${B}/subscription`, {}) as any;
    expect(b.plan).toBeNull();
    expect(b.pending).toMatchObject({ product: 'TPE', amount: 5000 });
    expect(b.history.every((h: any) => h.product === 'TPE')).toBe(true);
  });
});

describe('interrupteurs serveur', () => {
  it('un compte non administrateur ne peut ni lire ni changer un interrupteur', async () => {
    await expect(owner.handle('GET', '/v2/admin/switches', {})).rejects.toMatchObject({ status: 403 });
  });
  it('un administrateur limité à un pays ne peut pas changer un interrupteur', async () => {
    tables['admin_scopes'] = [{ user_id: 'ci-admin', scope: 'CI' }];
    const ci = createEngine(database(true) as never, { id: 'ci-admin', name: 'CI', email: 'ci@example.com' });
    await expect(ci.handle('POST', '/v2/admin/switches/subscription_stacking', { enabled: false, note: 'essai' })).rejects.toMatchObject({ status: 403 });
  });
  it('couper le cumul des jours, avec une raison, est journalisé et s’applique au calcul', async () => {
    tables['admin_scopes'] = [{ user_id: 'olivier', scope: 'ALL' }];
    const admin = createEngine(database(true) as never, { id: 'olivier', name: 'Olivier', email: 'o@example.com' });
    await expect(admin.handle('POST', '/v2/admin/switches/subscription_stacking', { enabled: false })).rejects.toMatchObject({ status: 400 });
    await admin.handle('POST', '/v2/admin/switches/subscription_stacking', { enabled: false, note: 'retour arrière' });
    expect(tables['feature_switch_events']).toEqual([expect.objectContaining({ key: 'subscription_stacking', enabled: false, note: 'retour arrière', actor_id: 'olivier' })]);
    const a = await owner.handle('GET', `/v2/businesses/${A}/subscription`, {}) as any;
    expect(a.daysLeft).toBe(28);
  });
});
