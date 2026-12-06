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

import { bankReadiness, crmPipeline, hrDeadlines, supplierDebts } from '../one/businessTools';
describe('lot 60-3', () => {
  const now = Date.parse('2026-12-06T12:00:00Z');
  const row = (data: Record<string, unknown>) => ({ id: String(Math.random()), title: '', status: 'OPEN', data });
  it('CDD sans date de fin refusé', () => { expect(registryExtraError2({ entryType: 'EMPLOYEE', contractType: 'CDD', hireDate: '2026-01-01' })).toBeTruthy(); expect(registryExtraError2({ entryType: 'EMPLOYEE', contractType: 'CDI', hireDate: '2026-01-01' })).toBeNull(); });
  it('relances prospects dans 7 jours', () => { const r = crmPipeline([row({ entryType: 'PROSPECT', name: 'A', crmStage: 'QUOTE', nextAction: '2026-12-10', dealAmount: 1000 }), row({ entryType: 'PROSPECT', name: 'B', crmStage: 'WON' })], now); expect(r.due.map(d => d.name)).toEqual(['A']); expect(r.expected).toBe(1000); expect(r.won).toBe(1); });
  it('dettes fournisseurs hors payées', () => { expect(supplierDebts([row({ entryType: 'PURCHASE', purchaseStage: 'PAID', purchaseAmount: 5 }), row({ entryType: 'PURCHASE', purchaseStage: 'RECEIVED', purchaseAmount: 7 })], now).total).toBe(7); });
  it('fin d’essai dans 30 jours', () => { expect(hrDeadlines([row({ entryType: 'EMPLOYEE', name: 'C', trialEnd: '2026-12-20' })], now)).toHaveLength(1); });
  it('score financement', () => { expect(bankReadiness({ registered: true, invoices: 4, paidInvoices: 3, maxDaysLate: 0, contracts: 1, associates: 1 }).score).toBe(100); expect(bankReadiness({ registered: false, invoices: 0, paidInvoices: 0, maxDaysLate: 90, contracts: 0, associates: 0 }).score).toBe(0); });
});

import { assemblyCheck, licenceAlerts } from '../one/businessTools';
describe('lot 60-4', () => {
  it('SA AGE : quorum 1/2 puis 1/4, majorité 2/3', () => {
    expect(assemblyCheck({ form: 'SA', kind: 'AGE', second: false, presentPct: 40, forPct: 40 }).adopted).toBe(false);
    expect(assemblyCheck({ form: 'SA', kind: 'AGE', second: true, presentPct: 30, forPct: 20 }).adopted).toBe(true);
  });
  it('SARL extraordinaire : 3/4 des parts', () => { expect(assemblyCheck({ form: 'SARL', kind: 'AGE', second: false, presentPct: 100, forPct: 74 }).adopted).toBe(false); expect(assemblyCheck({ form: 'SARL', kind: 'AGE', second: false, presentPct: 100, forPct: 75 }).adopted).toBe(true); });
  it('SARL ordinaire 1re consultation : plus de la moitié des parts', () => { expect(assemblyCheck({ form: 'SARL', kind: 'AGO', second: false, presentPct: 60, forPct: 50 }).adopted).toBe(false); });
  it('licence expirant dans 90 jours', () => { expect(licenceAlerts([{ id: '1', title: '', status: 'OPEN', data: { entryType: 'LICENCE', name: 'L', licenceExpiry: '2027-01-15' } }], Date.parse('2026-12-06'))).toHaveLength(1); });
});
