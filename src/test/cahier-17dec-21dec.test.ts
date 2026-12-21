import { describe, expect, it } from 'vitest';
import { OUTLOOK_DAYS, cashOutlook } from '@/one/carnet';
import { stressTest } from '@/one/dataAnalytics';
import { packQuantity } from '@/one/businessTools';
import { treasury } from '@/one/insights';

describe('cahier du 17 décembre — lot du 21 décembre', () => {
  it('COP-04 : 50 000 − 65 000 → besoin de 15 000, sur 7 et 30 jours', () => {
    expect([...OUTLOOK_DAYS]).toEqual([7, 30]);
    const o = cashOutlook(50_000, 65_000, 25_000);
    expect(o.need).toBe(15_000);
    expect(o.withExpected).toBe(10_000);
    expect(cashOutlook(50_000, 20_000, 0).need).toBe(0);
  });
  it('FIN-02 : 500 000 − 380 000 − 80 000 = 40 000 ; −20 % → déficit de 60 000', () => {
    const s = stressTest(500_000, 380_000, 80_000);
    expect(s.left).toBe(40_000);
    expect(s.stressed).toBe(-60_000);
    expect(s.shortfall).toBe(60_000);
    expect(stressTest(500_000, 380_000, 80_000, 0).shortfall).toBe(0);
    expect(stressTest(Number.NaN, 0, 0).left).toBe(0);
  });
  it('STO-01 : 2 cartons de 12 − 7 = 17 ; sans conversion, refus', () => {
    expect(packQuantity({ packs: 2, perPack: 12, out: 7 })).toEqual({ qty: 17 });
    expect(packQuantity({ packs: 2, perPack: null })).toHaveProperty('error');
    expect(packQuantity({ packs: 2, perPack: 0 })).toHaveProperty('error');
    expect(packQuantity({ packs: 0, perPack: null, loose: 5 })).toEqual({ qty: 5 });
    expect(packQuantity({ packs: 1, perPack: 6, out: 7 })).toHaveProperty('error');
  });
  it('COP-02 : le solde porte la date de la dernière écriture validée', () => {
    const e = (status: string, date: string) => ({ id: date, date, status, label: '', lines: [{ account: '571', debit: 1000, credit: 0 }] });
    const t = treasury([e('APPROVED', '2026-11-03'), e('APPROVED', '2026-12-01'), e('DRAFT', '2026-12-15')] as never, []);
    expect(t.asOf).toBe('2026-12-01');
    expect(treasury([], []).asOf).toBeNull();
  });
});
