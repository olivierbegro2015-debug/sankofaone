import { describe, it, expect } from 'vitest';
import { orient, zoneOf } from '@/one/orientation';
describe('orientation 360', () => {
  it('registered business is never sent to creation', () => { expect(orient('REGISTERED', 'SN').track).toBe('MANAGE'); });
  it('unsure is never treated as not registered', () => { const o = orient('UNSURE', 'CI'); expect(o.track).toBe('CHECK_STATUS'); expect(o.requiresHumanReview).toBe(true); });
  it('zones: CI, OHADA, non-OHADA', () => { expect(zoneOf('CI')).toBe('CI'); expect(zoneOf('TG')).toBe('OHADA'); expect(zoneOf('GH')).toBe('NON_OHADA'); });
  it('non-OHADA never cites OHADA as applicable', () => { expect(orient('PROJECT', 'KE').reasons.join(' ')).toContain('pas les règles OHADA'); });
});
