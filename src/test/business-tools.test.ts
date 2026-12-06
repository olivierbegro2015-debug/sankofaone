import { describe, expect, it } from 'vitest';
import { tenderDeadlines, dunningStage, searchActivities, stockSummary, tenderEligibility, trademarkRenewal } from '@/one/businessTools';
import { registryExtraError2 } from '@/one/registryExtras';

describe('lot 60-2', () => {
  it('stock value and low alert', () => {
    const s = stockSummary([{ id: '1', title: 'Riz', status: 'OPEN', data: { entryType: 'STOCK', name: 'Riz', stockQty: 4, unitCost: 1000, minQty: 5 } }]);
    expect(s.totalValue).toBe(4000); expect(s.low).toHaveLength(1);
  });
  it('dunning stages', () => { expect(dunningStage(0)).toBe('NONE'); expect(dunningStage(10)).toBe('COURTEOUS'); expect(dunningStage(30)).toBe('FIRM'); expect(dunningStage(60)).toBe('FORMAL_NOTICE'); });
  it('trademark renewal at 10 years', () => {
    const r = trademarkRenewal('2017-03-01', Date.parse('2026-12-06'));
    expect(r.dueDate).toBe('2027-03-01'); expect(r.state).toBe('OPEN');
  });
  it('tender eligibility', () => { expect(tenderEligibility({ registered: true }).ready).toBe(false); });
  it('nomenclature search', () => { expect(searchActivities('restauration')[0]?.[0]).toBe('I'); });
  it('validates stock and trademark', () => {
    expect(registryExtraError2({ entryType: 'STOCK', stockQty: -1, unitCost: 1 })).not.toBeNull();
    expect(registryExtraError2({ entryType: 'TRADEMARK', tmOffice: 'OAPI', filingDate: '2020-01-01' })).toBeNull();
  });
  it('tender deadline within 30 days', () => {
    const t = tenderDeadlines([{ id: '1', title: 'x', status: 'OPEN', data: { entryType: 'TENDER', name: 'Route', tenderDeadline: '2026-12-16' } }], Date.parse('2026-12-06T12:00:00Z'));
    expect(t[0]?.daysLeft).toBe(11);
    expect(registryExtraError2({ entryType: 'TENDER', tenderDeadline: 'x' })).not.toBeNull();
  });
});
