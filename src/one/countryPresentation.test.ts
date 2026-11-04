import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryPack } from './countries';
import { canUseIvorianFees, localTariff } from './countryPresentation';
import { countryLocal } from './countryLocal';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';

describe('National currency and fee boundaries', () => {
  it('keeps national currencies distinct from FCFA', () => {
    expect(countryPack('NG')?.currency).toBe('NGN');
    expect(countryPack('MA')?.currency).toBe('MAD');
    expect(countryPack('ZA')?.currency).toBe('ZAR');
    expect(countryPack('CM')?.currency).toBe('XAF');
    expect(COUNTRIES.every(c => /^[A-Z]{3}$/.test(c.currency))).toBe(true);
  });
  it('does not relabel XOF amounts as another currency without an approved rate', () => {
    expect(localTariff('CI', 20000, 'fr')).toContain('20');
    expect(localTariff('NG', 20000, 'en')).toBe('Local price on quotation · NGN');
    expect(localTariff('CM', 20000, 'fr')).toBe('Tarif local sur devis · XAF');
  });
  it('limits CEPICI and lease estimates to Côte d’Ivoire', () => {
    expect(canUseIvorianFees('CI')).toBe(true);
    for (const c of COUNTRIES.filter(c => c.code !== 'CI')) expect(canUseIvorianFees(c.code)).toBe(false);
  });
  it('does not treat a known agency as certified document requirements', () => {
    expect(countryLocal('SN', 'fr').confirmed).toBe(false);
    expect(countryLocal('LY', 'ar').forms).toEqual([]);
    expect(NATIONAL_DOCUMENTS['GH']?.authority).toBe('Office of the Registrar of Companies (ORC)');
    expect(NATIONAL_DOCUMENTS['GH']?.documents).toContain('Incorporation forms / Form 3');
  });
});