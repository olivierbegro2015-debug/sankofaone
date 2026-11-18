import { describe, expect, it } from 'vitest';
import { partnerOnlyMenu } from '@/one/navAccess';

describe('partner menu', () => {
  it('an approved partner or state-desk agent sees only the lower menu', () => {
    expect(partnerOnlyMenu({ isPartner: true, isAdmin: false, desk: null })).toBe(true);
  });
  it('an admin who is also a partner keeps every menu', () => {
    expect(partnerOnlyMenu({ isPartner: true, isAdmin: true })).toBe(false);
  });
  it('a client keeps every menu', () => {
    expect(partnerOnlyMenu({ isPartner: false })).toBe(false);
    expect(partnerOnlyMenu(null)).toBe(false);
  });
});
