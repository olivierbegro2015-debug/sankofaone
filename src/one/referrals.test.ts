import { describe, expect, it } from 'vitest';
import { isReferralCode, normalizeCode, referredPrice, rewardStart, REFERRER_FREE_DAYS } from './referrals';

describe('parrainage', () => {
  it('le filleul a 10 % de remise', () => {
    expect(referredPrice(5_000)).toBe(4_500);
    expect(referredPrice(15_000)).toBe(13_500);
    expect(referredPrice(20_000)).toBe(18_000);
  });
  it('le parrain reçoit 1 mois offert', () => { expect(REFERRER_FREE_DAYS).toBe(30); });
  it('le mois offert commence après l’abonnement en cours', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    expect(rewardStart(now, new Date('2026-11-01T00:00:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(rewardStart(now, null)).toBe(now);
    expect(rewardStart(now, new Date('2026-09-01T00:00:00Z'))).toBe(now);
  });
  it('codes', () => { expect(normalizeCode(' ab12-cd34 ')).toBe('AB12CD34'); expect(isReferralCode('AB12CD34')).toBe(true); expect(isReferralCode('XYZ')).toBe(false); });
});
