import { describe, expect, it } from 'vitest';
import { computeItf, isPnriCountry } from '@/one/pnriCi';

describe('PNRI Côte d’Ivoire', () => {
  it('réservé à la Côte d’Ivoire', () => {
    expect(isPnriCountry('CI')).toBe(true);
    expect(isPnriCountry('SN')).toBe(false);
  });
  it('exemple ITF du cahier = 45,5/100', () => {
    expect(computeItf({ identification: 1, formalisation: 0.6, gestion: 0.4, fiscal: 0.2, social: 0.3, formation: 0.5, financement: 0.2 })).toBe(45.5);
  });
  it('bornes 0 et 100', () => {
    expect(computeItf({})).toBe(0);
    expect(computeItf({ identification: 2, formalisation: 1, gestion: 1, fiscal: 1, social: 1, formation: 1, financement: 1 })).toBe(100);
  });
});

import { dailySurplus, monthlyPayment, maxLoan } from '@/one/pnriCi';
describe('PNRI outils de gestion', () => {
  it('excédent du jour : 25 000 encaissés, 16 000 dépensés = 9 000', () => expect(dailySurplus(25000, 16000)).toBe(9000));
  it('mensualité sans intérêt = capital / durée', () => expect(monthlyPayment(120000, 0, 12)).toBe(10000));
  it('mensualité 1 000 000 à 12 %/an sur 12 mois', () => expect(monthlyPayment(1_000_000, 12, 12)).toBe(88849));
  it('capacité : un tiers de l’excédent mensuel', () => expect(maxLoan(30000, 0, 12)).toBe(120000));
});
