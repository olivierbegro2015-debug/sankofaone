import { describe, expect, it } from 'vitest';
import { adminQuarterlyCsv, buildAdminAnalytics, quarterOf, quarterTotals, type AnalyticsRows } from '@/one/adminAnalyticsRules';
describe('rapport trimestriel', () => {
  it('regroupe les mois par trimestre', () => { expect(quarterOf('2026-11')).toBe('2026-T4'); expect(quarterOf('2026-01')).toBe('2026-T1'); });
  it('additionne et marque les trimestres partiels', () => {
    const q = quarterTotals([{ month: '2026-09', value: 2 }, { month: '2026-10', value: 1 }, { month: '2026-11', value: 3 }, { month: '2026-12', value: 4 }]);
    expect(q).toEqual([{ quarter: '2026-T3', value: 2, complete: false }, { quarter: '2026-T4', value: 8, complete: true }]);
  });
  it('trois lignes du même mois ne forment pas un trimestre complet', () => {
    expect(quarterTotals([{ month: '2026-10', value: 1 }, { month: '2026-10', value: 2 }, { month: '2026-11', value: 3 }])).toEqual([{ quarter: '2026-T4', value: 6, complete: false }]);
  });
  it('un filtre du 15 octobre au 11 décembre reste partiel même avec trois mois', () => {
    const raw: AnalyticsRows = { businesses: [], profiles: [], records: [], proofs: [], payments: [], wa: [], ai: [], funnel: [], census: [] };
    const d = buildAdminAnalytics(raw, { country: 'ALL', start: '2026-10-15', end: '2026-12-11', channel: 'ALL' }, { global: false, countries: ['CI'] }, new Date('2026-12-11'));
    expect(adminQuarterlyCsv(d)).toContain('non (période partielle)');
    expect(adminQuarterlyCsv(d)).toContain('CI');
  });
  it('neutralise une formule dans les valeurs traduites de l’export', () => {
    const raw: AnalyticsRows = { businesses: [], profiles: [], records: [], proofs: [], payments: [], wa: [], ai: [], funnel: [], census: [] };
    const d = buildAdminAnalytics(raw, { country: 'ALL', start: '2026-01-01', end: '2026-03-31', channel: 'ALL' }, { global: true, countries: [] }, new Date('2026-12-11'));
    expect(adminQuarterlyCsv(d, () => '=1+1')).toContain("'=1+1");
  });
});
