import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { fundingPackError, groupDigits, parseUseOfFunds, projectFinancials, toNumber, type FundingValues } from './fundingPack';
import { buildFundingPack, pdfSafe } from './fundingPack.server';

const base: FundingValues = {
  tagline: 'Des repas sains livrés aux bureaux d’Abidjan', stage: 'ACTIVE', problem: 'Les employés mangent mal et perdent du temps.', solution: 'Une cuisine centrale et des livraisons à heure fixe.',
  offer: 'Abonnements repas, traiteur.', targetCustomers: 'Entreprises du Plateau et de Cocody.', advantage: 'Recettes locales, prix fixes.', businessModel: 'Abonnement mensuel par salarié.',
  team: 'Awa, cheffe ; Koffi, logistique.', revenueY1: '24 000 000', growth: '20', grossMargin: '40', fixedCosts: '6 000 000', amountNeeded: '10 000 000', fundingType: 'LOAN',
  useOfFunds: 'Équipement de cuisine : 6 000 000\nVéhicule de livraison : 4 000 000', contact: '+225 07 00 00 00 00',
};

describe('financing documents pack', () => {
  it('requires the core answers and at least one document', () => {
    expect(fundingPackError(base, [])).toBe('Choisis au moins un document.');
    expect(fundingPackError({ ...base, problem: '' }, ['ONE_PAGER'])).toContain('Le problème que tu résous');
    expect(fundingPackError({ ...base, grossMargin: '0' }, ['TEASER'])).toContain('Marge brute');
    expect(fundingPackError({ ...base, fundingType: 'CRYPTO' }, ['TEASER'])).toContain('Type de financement');
    expect(fundingPackError(base, ['BUSINESS_PLAN', 'PITCH_DECK', 'TEASER', 'ONE_PAGER'])).toBeNull();
  });
  it('reads amounts typed with spaces, dots or commas', () => {
    expect(toNumber('24 000 000')).toBe(24000000);
    expect(toNumber('1.500.000')).toBe(1500000);
    expect(toNumber('12,5')).toBe(12.5);
    expect(groupDigits(12500000)).toBe('12 500 000');
  });
  it('projects three years from the owner’s own hypotheses', () => {
    const f = projectFinancials(base);
    expect(f.years.map(y => y.revenue)).toEqual([24000000, 28800000, 34560000]);
    expect(f.years[0]).toMatchObject({ grossProfit: 9600000, fixedCosts: 6000000, result: 3600000 });
    expect(f.years[1]!.fixedCosts).toBe(6300000); // 5 % by default
    expect(f.breakEvenRevenue).toBe(15000000);
  });
  it('splits the use of funds into amounts', () => {
    expect(parseUseOfFunds(base['useOfFunds']!)).toEqual([{ label: 'Équipement de cuisine', amount: 6000000 }, { label: 'Véhicule de livraison', amount: 4000000 }]);
    expect(parseUseOfFunds('Formation du personnel')).toEqual([{ label: 'Formation du personnel', amount: null }]);
  });
  it('builds every document as a readable file', async () => {
    const files = await buildFundingPack({ name: 'Repas Bureau', country: 'CI', countryName: 'Côte d’Ivoire', legalForm: 'SARL', activity: 'Restauration', currency: 'XOF' }, { ...base, team: 'Awa — cheffe 🍲 · Koffi' }, ['BUSINESS_PLAN', 'PITCH_DECK', 'TEASER', 'ONE_PAGER'], 'fr', true);
    expect(files.map(f => f.name)).toEqual(['Business plan — Repas Bureau.docx', 'Business plan — Repas Bureau.pdf', 'Pitch deck — Repas Bureau.pdf', 'Teaser — Projet confidentiel.pdf', 'One pager — Repas Bureau.pdf']);
    const deck = await PDFDocument.load(files[2]!.bytes); expect(deck.getPageCount()).toBe(10);
    const one = await PDFDocument.load(files[4]!.bytes); expect(one.getPageCount()).toBe(1);
    expect(pdfSafe('a\u202Fb 🍲')).toBe('a b ?');
  });
});
