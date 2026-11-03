import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryPack, requiresStaffReview } from '../one/countries';

describe('African country preparation', () => {
  it('prioritizes Côte d’Ivoire', () => {
    expect(COUNTRIES[0].code).toBe('CI');
    expect(countryPack('CI')?.name).toBe('Côte d’Ivoire');
  });
  it('supports distinct country contexts without changing the current XOF accounting', () => {
    expect(countryPack('SN')?.name).toBe('Sénégal');
    expect(countryPack('BJ')?.currency).toBe('XOF');
    expect(countryPack('ZZ')).toBeUndefined();
  });
  it.each(['formalizations', 'contracts', 'invoices'])('requires staff approval for %s', kind => {
    expect(requiresStaffReview(kind, 'APPROVED')).toBe(true);
    expect(requiresStaffReview(kind, 'IN_REVIEW')).toBe(false);
  });
});