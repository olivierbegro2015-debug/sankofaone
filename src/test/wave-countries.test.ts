import { describe, it, expect } from 'vitest';
import { WAVE_COUNTRIES, isWaveCountry, waveLine } from '@/one/waveCountries';
import { COUNTRIES, countryPack } from '@/one/countries';
import { chargeNotice } from '@/one/countryPresentation';

// Demande d'Olivier (30 déc.) : tous les pays Wave présents sur SANKOFA ONE ; prix en monnaie locale, encaissement en FCFA.
describe('pays Wave', () => {
  it('les 12 pays Wave sont tous proposés sur SANKOFA ONE', () => {
    expect(WAVE_COUNTRIES).toHaveLength(12);
    for (const c of WAVE_COUNTRIES) expect(COUNTRIES.some(p => p.code === c)).toBe(true);
  });
  it('un pays sans Wave n’annonce rien', () => {
    expect(isWaveCountry('NG')).toBe(false);
    expect(waveLine('NG', 'fr')).toBeNull();
  });
  it('hors zone FCFA : monnaie locale affichée, FCFA encaissés, dans chaque langue', () => {
    for (const c of WAVE_COUNTRIES) for (const lang of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      expect(waveLine(c, lang)).toContain('Wave');
      expect(waveLine(c, lang)).toContain('FCFA');
      const currency = countryPack(c)!.currency;
      const notice = chargeNotice(c, 5000, lang, null);
      if (currency === 'XOF' || currency === 'XAF') expect(notice).toBeNull();
      else expect(notice).toContain('XOF');
    }
  });
  it('la confirmation suit la langue du lecteur', () => {
    expect(chargeNotice('GM', 5000, 'en', null)).toMatch(/Continue\?$/);
    expect(chargeNotice('GM', 5000, 'en', null)).toContain('before any tax or discount');
  });
});
