import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { findCountry, normalizeCountryQuery, scopeCountries, searchCountries, toIso2, worldCountries } from './countrySearch';

const top = (q: string, lang: 'fr' | 'en' | 'pt' | 'es' | 'ar' = 'fr', scope: 'sankofa' | 'world' = 'world') => searchCountries(scopeCountries(scope), q, lang)[0]?.code;

describe('country catalogue', () => {
  it('contains every ISO country and all 54 platform countries', () => {
    expect(worldCountries().length).toBeGreaterThanOrEqual(245);
    expect(COUNTRIES.every(c => findCountry(c.code)?.african)).toBe(true);
    expect(scopeCountries('sankofa').length).toBe(54);
  });
  it('keeps existing values compatible (lower-case codes accepted, unknown rejected)', () => {
    expect(toIso2('ci')).toBe('CI');
    expect(toIso2('ZZ')).toBe('');
    expect(toIso2('')).toBe('');
  });
});

describe('country search', () => {
  it('ignores accents and case', () => {
    expect(top('cote d ivoire')).toBe('CI');
    expect(top('SÉNÉGAL')).toBe('SN');
    expect(normalizeCountryQuery('Côte d’Ivoire')).toBe('cote d ivoire');
  });
  it('finds names in French, English, Portuguese, Spanish and Arabic', () => {
    expect(top('Ivory Coast', 'en')).toBe('CI');
    expect(top('Costa do Marfim', 'pt')).toBe('CI');
    expect(top('Camerún', 'es')).toBe('CM');
    expect(top('المغرب', 'ar')).toBe('MA');
    expect(top('allemagne')).toBe('DE');
  });
  it('tolerates common typos', () => {
    expect(top('senegale')).toBe('SN');
    expect(top('camerun')).toBe('CM');
    expect(top('maroco')).toBe('MA');
    expect(top('burkinna')).toBe('BF');
  });
  it('matches ISO codes and dialling codes', () => {
    expect(top('CI')).toBe('CI');
    expect(top('+225')).toBe('CI');
    expect(top('00221')).toBe('SN');
    expect(top('237')).toBe('CM');
  });
  it('understands common abbreviations', () => {
    expect(top('RDC')).toBe('CD');
    expect(top('congo brazza')).toBe('CG');
    expect(top('usa')).toBe('US');
  });
  it('puts African platform countries first on ambiguous searches', () => {
    const codes = searchCountries(scopeCountries('world'), 'gu', 'fr').map(c => c.code);
    expect(codes.indexOf('GN')).toBeLessThan(codes.indexOf('GT'));
  });
  it('returns nothing for gibberish', () => {
    expect(searchCountries(scopeCountries('world'), 'xqzwv', 'fr')).toEqual([]);
  });
});
