import { describe, expect, it } from 'vitest';
import { officialUiLang, isUiLang } from '../one/i18n';
import { officialLang } from '../one/simulator';
import { initialUiLang, resolveUiLang } from '../one/useUiLang';
import { parseVisitorCookie } from '../one/visitorPrefs';
// Concrete country list from the requested Arabic-speaking-country coverage; independent of the production list.
const countries = ['MA', 'DZ', 'TN', 'LY', 'EG', 'SD', 'MR', 'SO', 'DJ', 'KM'];
describe('Première ouverture des pays arabophones', () => {
  for (const country of countries) {
    it(`${country} commence en arabe malgré un lien français/anglais ou un ancien affichage`, () => {
      expect(officialUiLang(country)).toBe('ar'); expect(officialLang(country)).toBe('ar');
      expect(resolveUiLang(country, 'en', { CI: 'fr' }, 'fr')).toBe('ar');
      expect(initialUiLang(undefined, country, 'en', { country, lang: 'fr' })).toBe('ar');
      expect(initialUiLang(undefined, country, 'fr', {})).toBe('ar');
    });
  }
  it('préserve une préférence explicitement choisie et n’applique pas celle d’un autre pays', () => {
    expect(parseVisitorCookie('MA-fr-u')).toEqual({ country: 'MA', lang: 'fr', explicit: true });
    expect(initialUiLang(undefined, 'MA', undefined, parseVisitorCookie('MA-fr-u'))).toBe('fr');
    expect(initialUiLang(undefined, 'EG', undefined, parseVisitorCookie('MA-fr-u'))).toBe('ar');
  });
  it('les pays non arabophones gardent leur langue, seules cinq langues sont acceptées', () => {
    expect(officialUiLang('CI')).toBe('fr'); expect(officialUiLang('GH')).toBe('en'); expect(officialUiLang('AO')).toBe('pt');
    expect(isUiLang('constructor')).toBe(false); expect(isUiLang('__proto__')).toBe(false);
    for (const lang of ['fr', 'en', 'pt', 'es', 'ar']) expect(isUiLang(lang)).toBe(true);
  });
});