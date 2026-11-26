import { describe, expect, it } from 'vitest';
import { simulate, quote, leaseFees, SANKOFA_FORMALIZATION_FEE, SANKOFA_VAT_RATE, sankofaVat, SUBSCRIPTIONS } from '../one/simulator';

describe('pricing', () => {
  it('Sankofa formalization fee is 20 000 FCFA, separate from CEPICI', () => {
    expect(SANKOFA_FORMALIZATION_FEE).toBe(20_000);
    const q = quote('SARL');
    expect(q.lines.find(l => l.kind === 'HONORAIRES')?.amount).toBe(20_000);
    expect(q.lines.find(l => l.kind === 'REGLEMENTAIRE')?.amount).toBe(15_000);
    expect(q.total).toBe(68_000);
  });
  it('EI CEPICI base fee is 10 000 FCFA', () => expect(quote('EI').total).toBe(63_000));
  it('subscriptions: TPE 5 000, PME 15 000, large on quote', () => {
    expect(SUBSCRIPTIONS.map(s => s.monthly)).toEqual([5_000, 15_000, null]);
  });
  it('lease registration is 2.5% of annual rents + 500 FCFA x 4 pages x 4 exemplaires', () => {
    const q = quote('EI', { monthlyRent: 100_000, leaseMonths: 12, leasePages: 4 });
    expect(q.lines.find(l => l.label.includes('Enregistrement du bail'))?.amount).toBe(30_000); // 100 000 x 12 x 2,5 %
    expect(q.lines.find(l => l.label.includes('Timbres du bail'))?.amount).toBe(8_000); // 500 x 4 pages x 4 exemplaires
    expect(q.total).toBe(10_000 + 30_000 + 8_000 + 20_000);
  });
});

describe('simulator rules', () => {
  it('seul + démarrer simplement -> EI', () => expect(simulate({ activity: 'COMMERCE', team: 'ONE', budget: 'LT500K', goal: 'SIMPLE', country: 'CI' }).recommended).toBe('EI'));
  it('seul + protéger -> SARLU', () => expect(simulate({ activity: 'SERVICES', team: 'ONE', budget: '500K2M', goal: 'PROTECT', country: 'CI' }).recommended).toBe('SARLU'));
  it('affiche les statuts dans les étapes de la société et prépare le dossier de l’entreprise individuelle', () => {
    const person = { activity: 'COMMERCE', team: 'ONE', budget: 'LT500K', country: 'CI' };
    expect(simulate({ ...person, goal: 'SIMPLE' }).steps[2]).toBe('On prépare ton dossier');
    expect(simulate({ ...person, goal: 'PROTECT' }).steps[2]).toContain('les statuts');
  });
  it('associés -> SARL', () => expect(simulate({ activity: 'SERVICES', team: 'MANY', budget: 'GT2M', goal: 'PARTNERS', country: 'SN' }).recommended).toBe('SARL'));
  it('investisseurs à plusieurs -> SAS', () => expect(simulate({ activity: 'SERVICES', team: 'MANY', budget: 'GT2M', goal: 'INVESTORS', country: 'CI' }).recommended).toBe('SAS'));
  it('autre pays OHADA -> revue humaine', () => expect(simulate({ activity: 'COMMERCE', team: 'ONE', budget: 'UNSURE', goal: 'SIMPLE', country: 'OHADA' }).requiresHumanReview).toBe(true));
});
describe('bail obligatoire', () => {
  it.each([0, 1000, 25000, 50000])('applies the 25 000 FCFA registration minimum for rent %s', rent => {
    expect(leaseFees(rent).registration).toBe(25_000); expect(leaseFees(rent).total).toBe(33_000);
  });
  it('keeps the proportional calculation above the minimum', () => expect(leaseFees(100000).total).toBe(38000));
  it('loyers annuels sur 12 mois : 100 000/mois → 1 200 000, enregistrement 30 000', () => {
    const q = quote('SARL', { monthlyRent: 100_000 });
    expect(q.lines.find(l => l.label.startsWith('Enregistrement du bail'))?.amount).toBe(30_000);
    expect(q.total).toBe(15_000 + 30_000 + 8_000 + 20_000);
  });
});

describe('TVA sur les honoraires Sankofa', () => {
  it('le taux est de 0 %', () => expect(SANKOFA_VAT_RATE).toBe(0));
  it('la ligne TVA apparaît dans le devis à 0 FCFA sans changer le total', () => {
    const q = quote('SARL');
    expect(q.lines.find(l => l.label.startsWith('TVA'))?.amount).toBe(0);
    expect(q.total).toBe(68_000);
  });
  it('20 000 FCFA d’honoraires donnent 0 FCFA de TVA', () => expect(sankofaVat(20_000)).toBe(0));
});
