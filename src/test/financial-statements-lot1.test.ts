import { describe, expect, it } from 'vitest';
import { EF_OFFERS, EF_PRICE_APPROVED, EF_STATEMENTS, efEligibility, efFiscalYearError } from '@/one/financialStatements';

describe('États financiers — choix SMT / système normal (seuils HT stricts)', () => {
  it('commerce : SMT sous 60 M, normal à 60 M', () => {
    expect(efEligibility({ country: 'CI', sector: 'NEGOCE', turnoverHT: 59_999_999 })).toMatchObject({ ok: true, regime: 'SMT', threshold: 60_000_000 });
    expect(efEligibility({ country: 'CI', sector: 'NEGOCE', turnoverHT: 60_000_000 })).toMatchObject({ ok: true, regime: 'NORMAL' });
  });
  it('artisanat : seuil 40 M ; services : seuil 30 M', () => {
    expect(efEligibility({ country: 'CI', sector: 'ARTISANAT', turnoverHT: 39_999_999 })).toMatchObject({ regime: 'SMT' });
    expect(efEligibility({ country: 'CI', sector: 'ARTISANAT', turnoverHT: 40_000_000 })).toMatchObject({ regime: 'NORMAL' });
    expect(efEligibility({ country: 'CI', sector: 'SERVICES', turnoverHT: 29_999_999 })).toMatchObject({ regime: 'SMT' });
    expect(efEligibility({ country: 'CI', sector: 'SERVICES', turnoverHT: 30_000_000 })).toMatchObject({ regime: 'NORMAL' });
  });
  it('l’option pour le système normal est respectée', () => {
    expect(efEligibility({ country: 'CI', sector: 'SERVICES', turnoverHT: 1_000_000, optionNormal: true })).toMatchObject({ regime: 'NORMAL' });
  });
  it('activité mixte et secteurs à règles propres : avis humain, pas de choix automatique', () => {
    expect(efEligibility({ country: 'CI', sector: 'MIXTE', turnoverHT: 10_000_000 })).toMatchObject({ ok: false, code: 'NEEDS_REVIEW', humanReview: true });
    expect(efEligibility({ country: 'CI', sector: 'SPECIFIQUE', turnoverHT: 10_000_000 })).toMatchObject({ ok: false, code: 'SECTOR_EXCLUDED', humanReview: true });
    expect(efEligibility({ country: 'CI', sector: 'OSC', turnoverHT: 10_000_000 })).toMatchObject({ ok: false, code: 'OSC_SYCEBNL' });
  });
  it('Côte d’Ivoire seulement pour l’instant', () => {
    expect(efEligibility({ country: 'SN', sector: 'NEGOCE', turnoverHT: 1 })).toMatchObject({ ok: false, code: 'COUNTRY_PENDING' });
    expect(efEligibility({ country: 'MA', sector: 'NEGOCE', turnoverHT: 1 })).toMatchObject({ ok: false, code: 'COUNTRY_PENDING' });
  });
  it('chiffre d’affaires manquant ou négatif refusé (jamais remplacé par zéro)', () => {
    for (const v of [null, '', -1, 1.5, 'abc']) expect(efEligibility({ country: 'CI', sector: 'NEGOCE', turnoverHT: v })).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
  });
});

describe('États financiers — contenu, exercice et prix', () => {
  it('le SMT ne contient pas le tableau des flux du système normal', () => {
    expect(EF_STATEMENTS.NORMAL).toContain('Tableau des flux de trésorerie');
    expect(EF_STATEMENTS.SMT).not.toContain('Tableau des flux de trésorerie');
  });
  it('exercices : 5 derniers + en cours', () => {
    expect(efFiscalYearError(2025, 2026)).toBeNull();
    expect(efFiscalYearError(2021, 2026)).toBeNull();
    expect(efFiscalYearError(2020, 2026)).not.toBeNull();
    expect(efFiscalYearError(2027, 2026)).not.toBeNull();
  });
  it('prix approuvés par Olivier le 20 nov. 2026 ; les montants vivent dans la grille de prix, pas dans les forfaits', () => {
    expect(EF_PRICE_APPROVED).toBe(true);
    expect(JSON.stringify(EF_OFFERS)).not.toMatch(/\d{2}\s?000/);
  });
});
