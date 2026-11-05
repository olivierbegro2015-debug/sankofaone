import { describe, expect, it } from 'vitest';
import { steeringStats } from './adminStats';
const now = Date.parse('2026-11-05T00:00:00Z');
const m = new Map([['b1', 'CI'], ['b2', 'SN']]);
describe('statistiques back office', () => {
  it('signale un dossier ouvert sans mouvement depuis plus de 7 jours', () => {
    const s = steeringStats([{ id: '1', status: 'IN_REVIEW', business_id: 'b1', created_at: '2026-10-01', updated_at: '2026-10-20T00:00:00Z' }], [], m, now);
    expect(s.stale[0]?.idleDays).toBe(16);
  });
  it('calcule le délai moyen et le taux d’aboutissement', () => {
    const s = steeringStats([{ status: 'OFFICIAL_PROOF_RECORDED', created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-05T00:00:00Z' }, { status: 'DRAFT' }], [], m, now);
    expect(s.avgDays).toBe(4); expect(s.completionRate).toBe(50);
  });
  it('totalise les paiements confirmés par pays', () => {
    const s = steeringStats([], [{ status: 'PAID', amount: 20000, business_id: 'b2' }, { status: 'PENDING', amount: 5000, business_id: 'b2' }], m, now);
    expect(s.revenueByCountry).toEqual([{ key: 'SN', amount: 20000 }]);
  });
});
