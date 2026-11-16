import { describe, expect, it } from 'vitest';
import { HOME_JOURNEYS, homeFaq, serviceTierCounts } from '@/one/v5/HomeSections';
import { COUNTRIES } from '@/one/countries';

describe('accueil réorganisé', () => {
  it('les trois parcours mènent aux intentions réelles du simulateur, dans l’ordre du cahier', () => {
    expect(HOME_JOURNEYS.map(j => [j.title, j.id])).toEqual([
      ['Formaliser mon activité', 'exerce'], ['Créer mon entreprise', 'creer'], ['Gérer mon entreprise', 'enregistree'],
    ]);
  });
  it('chaque pays a un seul niveau de service affiché', () => {
    const c = serviceTierCounts();
    expect(c.EXECUTION + c.ACCOMPAGNEMENT + c.INFORMATION).toBe(COUNTRIES.length);
  });
  it('la FAQ reprend les prix reçus et ne cite le CEPICI qu’en Côte d’Ivoire', () => {
    const ci = homeFaq({ ivorian: true, formalization: '20 000 FCFA', tpe: '5 000 FCFA / mois', pme: '15 000 FCFA / mois' });
    expect(ci).toHaveLength(6);
    expect(ci[0]?.a).toContain('20 000 FCFA');
    expect(ci[0]?.a).toContain('CEPICI');
    expect(ci[5]?.a).toContain('5 000 FCFA');
    expect(ci[5]?.a).toContain('15 000 FCFA');
    const sn = homeFaq({ ivorian: false, formalization: '20 000 FCFA', tpe: '5 000 FCFA / mois', pme: '15 000 FCFA / mois' });
    expect(sn[0]?.a).not.toContain('CEPICI');
  });
});
