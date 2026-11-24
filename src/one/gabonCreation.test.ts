import { describe, expect, it } from 'vitest';
import { gabonTemplatesAllowed } from './gabonCreation';
import { NATIONAL_FEES } from './nationalFees';
describe('Gabon', () => {
  it('aucun modèle tant qu’un juriste ne l’a pas validé', () => expect(gabonTemplatesAllowed()).toBe(false));
  it('frais officiels ANPI : SARL nationaux 85 000, non-nationaux 300 000', () => {
    const f = NATIONAL_FEES['GA']!.fees;
    expect(f.find(x => x.label.startsWith('SARL'))?.amount).toBe(85000);
    expect(f.find(x => x.label === 'Société — non-nationaux')?.amount).toBe(300000);
  });
});
