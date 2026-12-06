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

import { rstiContribution, cmuMonthly } from '@/one/pnriCi';
describe('RSTI et CMU (barème CNPS 2025)', () => {
  it('commerçant au plancher : 3 600', () => expect(rstiContribution('commercant', 0).total).toBe(3600));
  it('transporteur au plancher : 9 000', () => expect(rstiContribution('transporteur', 10).total).toBe(9000));
  it('180 000 de revenu : 21 600', () => expect(rstiContribution('artisan', 180000).total).toBe(21600));
  it('250 000 : 21 600 + 9 % de 70 000', () => expect(rstiContribution('artisan', 250000)).toMatchObject({ base: 21600, complementary: 6300 }));
  it('diaspora au plancher : 13 500', () => expect(rstiContribution('diaspora', 0).total).toBe(13500));
  it('CMU : 1 000 par personne', () => expect(cmuMonthly(4)).toBe(4000));
});
describe('RSTI base plafonnée (page CNPS Indépendant)', () => {
  it('la cotisation de base ne dépasse jamais 21 600', () => expect(rstiContribution('liberal', 1_000_000).base).toBe(21600));
});

import { unitMargin } from '@/one/pnriCi';
describe('PNRI-036 marge', () => {
  it('10 000 d’achat + 2 000 de frais pour 12 pièces vendues 1 500', () => {
    expect(unitMargin(10000, 2000, 12, 1500)).toEqual({ unitCost: 1000, margin: 500, ratePct: 33.3 });
  });
});

import { splitPersonal } from '@/one/pnriCi';
describe('PNRI-032 dépenses perso / pro', () => {
  it('signale quand la maison prend plus que ce que l’activité rapporte', () => {
    expect(splitPersonal(100000, 60000, 50000)).toEqual({ proResult: 40000, leftInBusiness: -10000, overdrawn: true });
  });
});

import { creditPosition } from '@/one/pnriCi';
describe('PNRI-033/034 crédits clients et dettes', () => {
  it('30 000 en caisse, clients doivent 20 000, je dois 45 000', () => {
    expect(creditPosition(30000, 20000, 45000)).toEqual({ net: -25000, afterAll: 5000, shortNow: true });
  });
});

import { cashForecast } from '@/one/pnriCi';
describe('PNRI-048 prévision', () => {
  it('50 000 en caisse, 100 000 entrent, 130 000 sortent : manque au 2e mois', () => {
    expect(cashForecast(50000, 100000, 130000)).toEqual({ list: [20000, -10000, -40000], firstShortMonth: 2 });
  });
});

import { stockStatus } from '@/one/pnriCi';
describe('stock simplifié (PNRI-035)', () => {
  it('40 pièces, 5 vendues par jour, 3 jours de livraison', () => {
    expect(stockStatus(40, 5, 3)).toEqual({ daysLeft: 8, reorderAt: 15, orderNow: false });
    expect(stockStatus(12, 5, 3).orderNow).toBe(true);
  });
});
