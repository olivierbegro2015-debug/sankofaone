import { describe, expect, it } from 'vitest';
import { subscriptionStats } from '@/one/subscriptionStats';

const now = Date.parse('2026-12-10T12:00:00Z');
const at = (d: number) => new Date(now - d * 864e5).toISOString();
const pay = (product: string, daysAgo: number, amount: number, vat = 0) => ({ product, status: 'PAID', amount, vat_amount: vat, currency: 'XOF', created_at: at(daysAgo), paid_at: at(daysAgo) });
describe('revenu récurrent mensuel et départs', () => {
  it('un mensuel compte entier, un annuel pour 1/12, hors TVA', () => {
    const s = subscriptionStats([
      { id: 'a', rows: [pay('TPE', 5, 5900, 900)], events: [] },
      { id: 'b', rows: [pay('PME_AN', 10, 150000)], events: [] },
    ] as never, now);
    expect(s.mrr).toBe(5000 + 12500);
    expect(s.churn30).toBe(0);
  });
  it('une entreprise partie dans les 30 derniers jours compte dans le taux de départ', () => {
    const s = subscriptionStats([
      { id: 'a', rows: [pay('TPE', 5, 5000)], events: [] },
      { id: 'b', rows: [pay('TPE', 45, 5000)], events: [] },
    ] as never, now);
    expect(s.lost30).toBe(1);
    expect(s.churn30).toBe(50);
  });
});
