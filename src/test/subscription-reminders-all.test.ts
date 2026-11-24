import { describe, it, expect, vi } from 'vitest';
vi.mock('@/one/switches.server', () => ({ switchOn: async (_db: unknown, k: string) => k === 'subscription_reminders' }));
const notified = new Set<string>();
vi.mock('@/one/notify.server', () => ({ notifyUsers: async (_db: unknown, ids: string[], n: { businessId: string }) => { notified.add(n.businessId); return ids; } }));
vi.mock('@/one/email/activityEmails.server', () => ({ sendActivityEmail: async () => undefined }));
import { runSubscriptionReminders } from '@/one/subscription.server';
import { SUBSCRIPTION_PRODUCTS } from '@/one/payments';

describe('rappels d’abonnement', () => {
  it('prévient les 1 200 entreprises concernées, sans plafond de 300', async () => {
    const now = Date.UTC(2026, 10, 24);
    const paidAt = new Date(now - 23 * 864e5).toISOString();
    const bids = Array.from({ length: 1200 }, (_, i) => `b${i}`);
    const payments = bids.map(b => ({ business_id: b, product: SUBSCRIPTION_PRODUCTS[0], status: 'PAID', created_at: paidAt, paid_at: paidAt }));
    const db = { from: (t: string) => {
      let bid: string | null = null;
      const rows = () => t === 'payments' ? (bid ? payments.filter(p => p.business_id === bid) : payments) : t === 'memberships' ? [{ user_id: `u-${bid}` }] : [];
      const q: any = { select: () => q, in: () => q, gte: () => q, not: () => q, order: () => q,
        eq: (c: string, v: string) => { if (c === 'business_id' || c === 'id') bid = v; return q; },
        range: (a: number, b: number) => Promise.resolve({ data: rows().slice(a, b + 1), error: null }),
        maybeSingle: () => Promise.resolve({ data: { name: 'X', country: 'CI', is_test: false }, error: null }),
        then: (r: any) => r({ data: rows(), error: null }) };
      return q; } };
    const out = await runSubscriptionReminders(db, now);
    expect(out.checked).toBe(1200);
    expect(notified.size).toBe(1200);
  });
});
