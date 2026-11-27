import { describe, expect, it } from 'vitest';
import { sharesBusiness } from '../one/referrals';

describe('Parrainage dans la même entreprise', () => {
  it('refuse deux comptes membres d’une même entreprise', () => expect(sharesBusiness(['b1', 'b2'], ['b3', 'b2'])).toBe(true));
  it('accepte deux entreprises différentes', () => expect(sharesBusiness(['b1'], ['b3'])).toBe(false));
  it('accepte un filleul sans entreprise', () => expect(sharesBusiness(['b1'], [])).toBe(false));
});
