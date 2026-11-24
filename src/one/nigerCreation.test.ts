import { describe, expect, it } from 'vitest';
import { nigerTemplatesAllowed } from './nigerCreation';
import { NATIONAL_FEES } from './nationalFees';
describe('Niger', () => {
  it('aucun modèle tant qu’un juriste ne l’a pas validé', () => expect(nigerTemplatesAllowed()).toBe(false));
  it('aucun frais affiché sans publication officielle', () => expect(NATIONAL_FEES['NE']!.fees).toEqual([]));
});
describe('Mali', () => {
  it('avis affiché et aucun frais ni pièce sans source officielle', () => {
    const m = NATIONAL_FEES['ML']!;
    expect(m.fees).toEqual([]); expect(m.documents).toEqual([]); expect(m.notice).toBeTruthy();
  });
});
describe('Guinée équatoriale', () => {
  it('avis affiché et aucun frais ni pièce sans source officielle', () => {
    const m = NATIONAL_FEES['GQ']!;
    expect(m.fees).toEqual([]); expect(m.documents).toEqual([]); expect(m.notice).toBeTruthy();
  });
});
import { NOTICES_NATIVE_REVIEWED } from './nationalFees';
describe('avis pays', () => {
  it('masqués tant que les locuteurs natifs ne les ont pas relus', () => expect(NOTICES_NATIVE_REVIEWED).toBe(false));
});
