import { describe, it, expect, vi } from 'vitest';
vi.mock('@/one/switches.server', () => ({ switchOn: async () => false }));
import { loadSubscription } from '@/one/subscription.server';
describe('abonnement lu en entier', () => {
  it('compte les 1 500 paiements confirmés, au-delà du plafond de 1 000', async () => {
    const paid = Array.from({ length: 1500 }, (_, i) => ({ product: 'TPE', status: 'PAID', amount: 5000, created_at: new Date(2026, 0, 1, 0, i).toISOString(), paid_at: null }));
    const db = { from: (t: string) => {
      let eqStatus = false; let lim = Infinity;
      const q: any = { select: () => q, in: () => q, eq: (c: string) => { if (c === 'status') eqStatus = true; return q; }, order: () => q,
        limit: (n: number) => { lim = n; return q; },
        range: (a: number, b: number) => Promise.resolve({ data: t === 'payments' ? paid.slice(a, b + 1) : [], error: null }),
        then: (r: any) => r({ data: t === 'payments' && !eqStatus ? paid.slice(0, lim) : [], error: null }) };
      return q; } };
    const out = await loadSubscription(db, 'b1');
    expect(out.rows.length).toBe(1500);
  });
});
