import { describe, expect, it } from 'vitest';
import { nigerTemplatesAllowed } from './nigerCreation';
import { NATIONAL_FEES } from './nationalFees';
describe('Niger', () => {
  it('aucun modèle tant qu’un juriste ne l’a pas validé', () => expect(nigerTemplatesAllowed()).toBe(false));
  it('aucun frais affiché sans publication officielle', () => expect(NATIONAL_FEES['NE']!.fees).toEqual([]));
});
