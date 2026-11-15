import { describe, expect, it, vi } from 'vitest';
import { secondStepMissing, SecondStepUnavailable } from '../one/authOtp.server';
import { alertContext } from '../one/notify.server';

type Row = Record<string, unknown>;
/** Minimal query builder: eq/in filters over in-memory tables; a table listed in `failing` answers with an error. */
function fakeDb(tables: Record<string, Row[]>, failing: string[] = []) {
  return {
    from(table: string) {
      const filters: ((r: Row) => boolean)[] = [];
      const result = () => failing.includes(table) ? { data: null, error: { message: 'down' } } : { data: (tables[table] ?? []).filter(r => filters.every(f => f(r))), error: null };
      const q: Record<string, unknown> = {
        select: () => q, limit: () => q, order: () => q,
        eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return q; },
        in: (k: string, v: unknown[]) => { filters.push(r => v.includes(r[k])); return q; },
        maybeSingle: async () => { const r = result(); return { data: r.data ? r.data[0] ?? null : null, error: r.error }; },
        then: (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(result()).then(ok, ko),
      };
      return q;
    },
  };
}

describe('V6.2 P0 : le second code n’est jamais considéré comme passé si la vérification échoue', () => {
  it('une erreur de lecture bloque la demande au lieu de laisser passer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(secondStepMissing(fakeDb({}, ['auth_factors']) as never, 'u', 's')).rejects.toBeInstanceOf(SecondStepUnavailable);
    await expect(secondStepMissing(fakeDb({ auth_factors: [{ user_id: 'u', kind: 'whatsapp', status: 'active' }] }, ['sms_verified_sessions']) as never, 'u', 's')).rejects.toBeInstanceOf(SecondStepUnavailable);
  });
  it('sans erreur, la règle reste la même', async () => {
    const factor = { auth_factors: [{ id: 'f', user_id: 'u', kind: 'whatsapp', status: 'active' }] };
    expect(await secondStepMissing(fakeDb({}) as never, 'u', 's')).toBe(false);
    expect(await secondStepMissing(fakeDb(factor) as never, 'u', 's')).toBe(true);
    expect(await secondStepMissing(fakeDb({ ...factor, sms_verified_sessions: [{ session_id: 's', user_id: 'u' }] }) as never, 'u', 's')).toBe(false);
  });
});

describe('V6.2 P1 : alertes WhatsApp selon l’abonnement de l’entreprise concernée', () => {
  const base = {
    whatsapp_contacts: [{ user_id: 'u', wa_id: '22500000000', opted_out_at: null }],
    businesses: [{ id: 'B', country: 'CI' }, { id: 'A', country: 'CI' }],
    records: [{ business_id: 'B', kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' }],
  };
  it('un abonnement PME payé pour une autre entreprise n’ouvre pas les alertes de celle-ci', async () => {
    const ctx = await alertContext(fakeDb({ ...base, payments: [{ business_id: 'A', product: 'PME', status: 'PAID', created_at: new Date().toISOString() }] }) as never, 'u', 'B');
    expect(ctx.enabled('SECURE')).toBe(false);
    expect(ctx.enabled('MANAGE')).toBe(false);
  });
  it('l’abonnement PME de cette entreprise ouvre ses alertes', async () => {
    const ctx = await alertContext(fakeDb({ ...base, payments: [{ business_id: 'B', product: 'PME', status: 'PAID', created_at: new Date().toISOString() }] }) as never, 'u', 'B');
    expect(ctx.enabled('SECURE')).toBe(true);
  });
});
