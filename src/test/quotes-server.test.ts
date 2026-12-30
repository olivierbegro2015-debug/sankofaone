import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory rows: only what the quote rules read and write.
const rows: Record<string, Record<string, unknown>[]> = {};
function from(table: string) {
  const filters: [string, unknown][] = [];
  let patch: Record<string, unknown> | null = null;
  const match = () => (rows[table] ??= []).filter(r => filters.every(([k, v]) => r[k] === v));
  const q: Record<string, unknown> = {
    select: () => q, order: () => q, limit: () => q, in: () => q,
    eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
    update: (p: Record<string, unknown>) => { patch = p; return q; },
    insert: (r: Record<string, unknown>) => {
      const row = { id: `id-${(rows[table] ??= []).length + 1}`, status: 'REQUESTED', version: 0, ...r };
      rows[table]!.push(row);
      return { select: () => ({ single: async () => ({ data: row, error: null }) }), then: (res: (v: unknown) => unknown) => res({ error: null }) };
    },
    maybeSingle: async () => { const found = match()[0] ?? null; if (patch && found) Object.assign(found, patch); return { data: found, error: null }; },
    then: (res: (v: unknown) => unknown) => res({ data: match(), error: null }),
  };
  return q;
}
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: (t: string) => from(t) } }));
vi.mock('@/one/staffAlerts.server', () => ({ alertStaffNow: vi.fn() }));
vi.mock('@/one/notify.server', () => ({ notifyUsers: vi.fn(async () => []) }));

const { createBusinessQuote, createOrgQuote, decide } = await import('@/one/quotes.server');
const ALL = { global: true, countries: [] };

beforeEach(() => {
  for (const k of Object.keys(rows)) delete rows[k];
  rows['memberships'] = [{ user_id: 'owner', business_id: 'asso', role: 'OWNER' }, { user_id: 'admin-member', business_id: 'asso', role: 'CASHIER' }];
  rows['businesses'] = [{ id: 'asso', name: 'Asso', country: 'CI', legal_form: 'ASSOCIATION' }];
});

describe('devis côté serveur', () => {
  const ask = (requestId: string) => createBusinessQuote('owner', { businessId: 'asso', requestId });
  const id = '0f1e2d3c-4b5a-4978-8796-a5b4c3d2e1f0';

  it('un seul devis ouvert par dossier, avec le minimum du type', async () => {
    await ask(id);
    await ask('1f1e2d3c-4b5a-4978-8796-a5b4c3d2e1f0');
    expect(rows['service_quotes']).toHaveLength(1);
    expect(rows['service_quotes']![0]).toMatchObject({ kind: 'OSC', category: 'association', floor_amount: 200_000 });
  });

  it('l’équipe ne descend pas sous le minimum et un administrateur membre ne chiffre pas', async () => {
    await ask(id);
    const quoteId = String(rows['service_quotes']![0]!['id']);
    const low = await decide('admin', ALL, { action: 'quote', quoteId, version: 0, amount: 20_000, scope: 'Dossier complet' });
    expect(low.ok).toBe(false);
    const member = await decide('admin-member', ALL, { action: 'quote', quoteId, version: 0, amount: 250_000, scope: 'Dossier complet' });
    expect(member.ok).toBe(false);
    const good = await decide('admin', ALL, { action: 'quote', quoteId, version: 0, amount: 250_000, scope: 'Dossier complet' });
    expect(good.ok).toBe(true);
    expect(rows['service_quotes']![0]).toMatchObject({ status: 'QUOTED', amount: 250_000, version: 1, accepted_version: null });
  });

  it('un administrateur d’un autre pays ne voit pas le devis', async () => {
    await ask(id);
    const r = await decide('admin', { global: false, countries: ['SN'] }, { action: 'quote', quoteId: String(rows['service_quotes']![0]!['id']), version: 0, amount: 250_000, scope: 'Dossier complet' });
    expect(r.ok).toBe(false);
  });

  it('un robot reçoit la même réponse et rien n’est enregistré', async () => {
    const r = await createOrgQuote({ kind: 'GROUP', requestId: id, contactName: 'Bot', contact: 'bot@x.ci', country: 'CI', hp: 'rempli', elapsedMs: 10_000 });
    expect(r.ok).toBe(true);
    expect(rows['service_quotes'] ?? []).toHaveLength(0);
  });
});
