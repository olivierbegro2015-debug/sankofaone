import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryPack } from './countries';
import { canUseIvorianFees, convertXof, localTariff, localThreshold } from './countryPresentation';
import { countryOffer } from './countryOffer';
import { countryLocal } from './countryLocal';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';

describe('National currency and fee boundaries', () => {
  it('preserves the FCFA fallback for an unknown country', () => {
    expect(localTariff('ZZ', 20000, 'en')).toBe('20,000 FCFA');
    expect(localThreshold('ZZ', 500000, 'en')).toBe('500,000 FCFA');
  });
  it('keeps national currencies distinct from FCFA', () => {
    expect(countryPack('NG')?.currency).toBe('NGN');
    expect(countryPack('MA')?.currency).toBe('MAD');
    expect(countryPack('ZA')?.currency).toBe('ZAR');
    expect(countryPack('CM')?.currency).toBe('XAF');
    expect(COUNTRIES.every(c => /^[A-Z]{3}$/.test(c.currency))).toBe(true);
  });
  it('converts FCFA amounts into the national currency', () => {
    expect(localTariff('CI', 20000, 'fr')).toMatch(/^20.000 FCFA$/);
    expect(localTariff('CM', 20000, 'fr')).toMatch(/^20.000 FCFA$/);
    expect(localTariff('GH', 20000, 'en')).toBe('… GHS');
    expect(localTariff('GH', 20000, 'en', { perEur: { GHS: 13 }, date: 'x' })).toBe('≈ 396 GHS');
    expect(localThreshold('GH', 500000, 'en', { perEur: { GHS: 13 }, date: 'x' })).toBe('≈ 9,900 GHS');
    expect(localThreshold('SN', 500000, 'fr')).toMatch(/^500.000 FCFA$/);
    expect(localTariff('MA', 20000, 'fr', { perEur: { MAD: 11 }, date: '2026-11-04' })).not.toContain('FCFA');
    expect(convertXof(655957, 'CVE')).toEqual({ amount: 110265, fixed: true });
    expect(convertXof(655957, 'NGN', { perEur: { NGN: 1600 }, date: 'x' })).toEqual({ amount: 1600000, fixed: false });
    expect(convertXof(20000, 'NGN')).toBeNull();
  });
  it('lists country-specific lines under each amount outside Côte d’Ivoire', () => {
    const gh = countryOffer('GH', 'en');
    expect(gh.feeTitle).toBe('Formalization fees, excluding ORC fees');
    expect(gh.fee).toContain('Certificat de constitution');
    expect(gh.pme.join(' ')).toContain('under national law');
    expect(gh.tpe.join(' ')).not.toMatch(/tax calendar/);
    const sn = countryOffer('SN', 'fr');
    expect(sn.pme.join(' ')).toContain('droit OHADA');
    expect(sn.tpe).toContain('Calendrier fiscal automatique avec rappels d’échéances');
    for (const c of COUNTRIES.filter(c => c.code !== 'CI')) {
      const o = countryOffer(c.code, 'fr');
      expect([o.feeTitle, ...o.fee, ...o.tpe, ...o.pme].join(' ')).not.toMatch(/CEPICI|ivoirien|Legalis|à confirmer/);
    }
  });
  it('limits CEPICI and lease estimates to Côte d’Ivoire', () => {
    expect(canUseIvorianFees('CI')).toBe(true);
    for (const c of COUNTRIES.filter(c => c.code !== 'CI')) expect(canUseIvorianFees(c.code)).toBe(false);
  });
  it('does not treat a known agency as certified document requirements', () => {
    expect(countryLocal('SN', 'fr').confirmed).toBe(false);
    // Hors OHADA : seule la forme nationale vérifiée (GLOBAL_LAW), toujours « à confirmer ».
    expect(countryLocal('LY', 'ar').forms).toEqual(['شركة ذات مسؤولية محدودة']);
    expect(countryLocal('LY', 'ar').confirmed).toBe(false);
    expect(NATIONAL_DOCUMENTS['GH']?.authority).toBe('Office of the Registrar of Companies (ORC)');
    expect(NATIONAL_DOCUMENTS['GH']?.documents).toContain('Incorporation forms / Form 3');
  });
});
describe('taux du jour illisible', () => {
  it('affiche le montant en FCFA au lieu de « … » quand le taux ne peut pas être lu', async () => {
    const { localTariff, RATES_UNAVAILABLE } = await import('./countryPresentation');
    expect(localTariff('GH', 20000, 'fr', RATES_UNAVAILABLE)).toBe(`${(20000).toLocaleString('fr-FR')} FCFA`);
    expect(localTariff('GH', 20000, 'fr', null)).toBe('… GHS');
  });
});

import { payableTariff } from './countryPresentation';
describe('prix payé affiché', () => {
  it('FCFA seul en zone CFA, FCFA + équivalent ailleurs', () => {
    expect(payableTariff('CI', 5000, 'fr')).toMatch(/^5.000 FCFA$/);
    expect(payableTariff('GH', 5000, 'en', { perEur: { GHS: 13 }, date: 'x' })).toBe('5,000 FCFA (≈ 99 GHS)');
  });
});
