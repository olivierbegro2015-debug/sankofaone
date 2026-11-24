import { describe, expect, it } from 'vitest';
import { congoTemplatesAllowed, CONGO_SARL_RULES } from './congoCreation';
import { NATIONAL_FEES } from './nationalFees';
describe('Congo', () => {
  it('aucun modèle tant qu’un juriste ne l’a pas validé', () => expect(congoTemplatesAllowed()).toBe(false));
  it('part sociale de SARL au moins 5 000 FCFA (décret 2017-41 art. 5)', () => expect(CONGO_SARL_RULES.minShareValueXaf).toBe(5000));
  it('taxe unique ACPCE : EI 100 000, SARL 300 000, SA/SAS 500 000', () => {
    const f = NATIONAL_FEES['CG']!.fees.map(x => x.amount);
    expect(f).toEqual([100000, 300000, 500000]);
  });
});
