import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryPack } from './countries';
import { canUseIvorianFees, convertXof, localTariff } from './countryPresentation';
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
  it('converts FCFA amounts into the national currency', () => {
    expect(localTariff('CI', 20000, 'fr')).toMatch(/^20.000 FCFA \(XOF\)$/);
    expect(localTariff('CM', 20000, 'fr')).toContain('· XAF');
    expect(localTariff('MA', 20000, 'fr', { perEur: { MAD: 11 }, date: '2026-11-04' })).not.toContain('FCFA');
    expect(convertXof(655957, 'CVE')).toEqual({ amount: 110265, fixed: true });
    expect(convertXof(655957, 'NGN', { perEur: { NGN: 1600 }, date: 'x' })).toEqual({ amount: 1600000, fixed: false });
    expect(convertXof(20000, 'NGN')).toBeNull();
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