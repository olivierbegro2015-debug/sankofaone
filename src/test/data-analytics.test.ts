import { describe, expect, it } from 'vitest';
import { businessAnalysis, forecastNext, growth, monthSeries, shareBy } from '@/one/dataAnalytics';

const now = new Date('2026-12-15T00:00:00Z');
const entry = (date: string, account: string, debit: number, credit: number) => ({ id: date + account, businessId: 'b', label: '', date, documentId: '', status: 'APPROVED' as const, createdAt: date, lines: [{ account, debit, credit, label: '' }] as never });
describe('analyse de données', () => {
  it('séries sur 12 mois, hors fenêtre ignorée', () => {
    const s = monthSeries([{ d: '2026-12-01' }, { d: '2026-11-03' }, { d: '2025-01-01' }], r => r.d, 12, now);
    expect(s).toHaveLength(12); expect(s.at(-1)).toEqual({ month: '2026-12', value: 1 }); expect(s.reduce((a, b) => a + b.value, 0)).toBe(2);
  });
  it('évolution et estimation', () => {
    expect(growth([{ value: 100 }, { value: 150 }])).toBe(50); expect(growth([{ value: 0 }, { value: 5 }])).toBeNull();
    expect(forecastNext([{ value: 10 }, { value: 20 }, { value: 30 }, { value: 60 }])).toBe(37);
  });
  it('parts en %', () => { expect(shareBy(['a', 'a', 'b', 'b'], x => x)[0]!.pct).toBe(50); });
  it('marge = recettes (classe 7) − dépenses (classe 6) des écritures validées', () => {
    const a = businessAnalysis([entry('2026-12-02', '701', 0, 100000), entry('2026-12-03', '601', 40000, 0), { ...entry('2026-12-04', '701', 0, 999), status: 'DRAFT' }], [], now);
    expect(a.source).toBe('LEDGER'); expect(a.totalIncome).toBe(100000); expect(a.totalExpenses).toBe(40000); expect(a.marginPct).toBe(60);
  });
});
