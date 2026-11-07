import { describe, expect, it } from 'vitest';
import { ALL_CAPABILITIES, countryCapability } from './countryCapability';

describe('country capability registry (V5 Country Packs)', () => {
  it('keeps all 54 African countries, 17 OHADA and 37 national-law states', () => {
    expect(ALL_CAPABILITIES).toHaveLength(54);
    expect(ALL_CAPABILITIES.filter(c => c.legalBase === 'OHADA')).toHaveLength(17);
    expect(ALL_CAPABILITIES.filter(c => c.legalBase === 'NATIONAL')).toHaveLength(37);
  });

  it('only Côte d’Ivoire is a pilot with local acts; every other country is assisted', () => {
    expect(ALL_CAPABILITIES.filter(c => c.level === 'PILOT').map(c => c.code)).toEqual(['CI']);
    expect(ALL_CAPABILITIES.filter(c => c.localActs).map(c => c.code)).toEqual(['CI']);
    expect(countryCapability('SN')?.level).toBe('ASSISTED');
  });

  it('never gives OHADA templates to a non-OHADA state', () => {
    for (const c of ALL_CAPABILITIES.filter(x => x.legalBase === 'NATIONAL')) expect(c.templates).toBe('NONE');
    expect(countryCapability('NG')?.legalBase).toBe('NATIONAL');
  });

  it('keeps automated filing blocked everywhere, even with a confirmed portal', () => {
    expect(ALL_CAPABILITIES.every(c => c.automatedFiling === 'BLOCKED_NO_AUTHORIZATION')).toBe(true);
  });

  it('returns null for an unknown country code', () => {
    expect(countryCapability('XX')).toBeNull();
  });
});
