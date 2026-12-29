// Audit of 29 December 2026: the money, deadline and import rules that were wrong.
import { describe, expect, it, vi } from 'vitest';
import { finalizeSankofaPayment, upgradeStillApplies } from '@/one/paymentFinalize.server';
import { planPeriods } from '@/one/payments';
import { commissionState } from '@/one/partnerClientele';
import { legalCalendar } from '@/one/insights';
import type { PayRow } from '@/one/payments';

const DAY = 86_400_000, T0 = Date.parse('2026-10-01T00:00:00Z');
const tpe: PayRow[] = [{ product: 'TPE', status: 'PAID', amount: 5000, created_at: new Date(T0).toISOString(), paid_at: new Date(T0).toISOString() } as PayRow];
const opts = { stack: true, planChange: true };

describe('paiements', () => {
  it('un PME acheté pendant un TPE ne fait perdre aucun jour TPE payé', () => {
    const pme = { product: 'PME', status: 'PAID', amount: 15000, created_at: new Date(T0 + 10 * DAY).toISOString(), paid_at: new Date(T0 + 10 * DAY).toISOString() } as PayRow;
    const periods = planPeriods([...tpe, pme], opts);
    const days = (plan: string) => periods.filter(p => p.product === plan).reduce((n, p) => n + (p.end - p.start) / DAY, 0);
    expect(days('PME')).toBe(30);
    expect(days('TPE')).toBe(30);
    expect(Math.max(...periods.map(p => p.end))).toBe(T0 + 60 * DAY);
  });
  it('un supplément TPE → PME confirmé après la fin du TPE ne s’applique plus', () => {
    expect(upgradeStillApplies(tpe, T0 + 10 * DAY, opts)).toBe(true);
    expect(upgradeStillApplies(tpe, T0 + 31 * DAY, opts)).toBe(false);
  });
  it('un paiement remboursé reste remboursé quand le prestataire renvoie « payé »', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    const db = { rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'p', product: 'TPE', status: 'REFUNDED', amount: 5000, currency: 'XOF' }, error: null }) }) }) }) };
    await finalizeSankofaPayment(db as never, { p_transaction: 't', p_status: 'PAID', p_amount: 5000, p_currency: 'XOF', p_payload: {} });
    expect(rpc).not.toHaveBeenCalled();
  });
  it('une commission à verser est annulée si le client est remboursé, une commission versée reste', () => {
    expect(commissionState('DUE', true)).toBe('CANCELLED');
    expect(commissionState('DUE', false)).toBe('DUE');
    expect(commissionState('PAID', true)).toBe('PAID');
  });
});

describe('calendrier juridique', () => {
  it('31 janvier + 1 mois tombe fin février, pas en mars', () => {
    const events = legalCalendar([{ id: 'c', kind: 'contracts', title: 'Bail', status: 'APPROVED', data: { startDate: '2027-01-31', durationMonths: 1 } } as never], new Date('2027-02-01T00:00:00Z'));
    expect(events[0]?.date).toBe('2027-02-28');
  });
});
