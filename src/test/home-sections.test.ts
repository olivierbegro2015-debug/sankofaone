import { describe, expect, it } from 'vitest';
import { HOME_JOURNEYS, availabilityText, homeFaq, serviceTierCounts } from '@/one/v5/HomeSections';
import { serviceLevel } from '@/one/serviceLevel';
import { HOME_JOURNEY, HOME_JOURNEY_GUIDE } from '@/one/v5/V31';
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
    expect(ci[1]?.a).toContain('d’autres pièces peuvent être demandées');
    expect(ci[5]?.a).toContain('5 000 FCFA');
    expect(ci[5]?.a).toContain('15 000 FCFA');
    const sn = homeFaq({ ivorian: false, formalization: '20 000 FCFA', tpe: '5 000 FCFA / mois', pme: '15 000 FCFA / mois' });
    expect(sn[0]?.a).not.toContain('CEPICI');
  });
  it('accueil multipays : « nous préparons et déposons » seulement là où Sankofa le fait, « nous te guidons » ailleurs', () => {
    for (const c of COUNTRIES) {
      const t = availabilityText(serviceLevel(c.code).tier);
      if (['SD', 'LY', 'DZ', 'BW', 'ER'].includes(c.code)) expect(t.title).toBe('nous te guidons pas à pas');
      else expect(t.title).toBe('nous préparons et déposons ton dossier');
    }
  });
  it('les 4 étapes « guide » ne promettent ni préparation ni dépôt par Sankofa', () => {
    expect(HOME_JOURNEY_GUIDE).toHaveLength(HOME_JOURNEY.length);
    expect(HOME_JOURNEY_GUIDE.map(s => s.title).join(' ')).not.toMatch(/On prépare|On dépose/);
  });
  it('hors Côte d’Ivoire, la FAQ ne dit pas « seulement » la pièce d’identité', () => {
    const sn = homeFaq({ ivorian: false, formalization: '20 000 FCFA', tpe: '5 000 FCFA / mois', pme: '15 000 FCFA / mois' });
    expect(sn[1]?.a).not.toMatch(/^Seulement/);
  });
});
