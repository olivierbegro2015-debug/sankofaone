import { describe, it, expect } from 'vitest';
import { associatesError, parseAssociates, shareAllocation } from '@/one/associates';
const two = [{ name: 'Awa Koné', address: 'Cocody', contribution: 600_000 }, { name: 'Yao Kouassi', address: 'Yopougon', contribution: 400_000 }];
describe('associés et parts', () => {
  it('apports égaux au capital : accepté', () => expect(associatesError(two, 1_000_000, 10_000, 'SARL')).toBeNull());
  it('apports différents du capital : refusé', () => expect(associatesError(two, 900_000, 10_000, 'SARL')).not.toBeNull());
  it('un seul associé : refusé', () => expect(associatesError([two[0]!], 600_000, 10_000, 'SARL')).not.toBeNull());
  it('part de SARL sous 5 000 FCFA : refusée', () => expect(associatesError(two, 1_000_000, 1_000, 'SARL')).not.toBeNull());
  it('apport non divisible en parts : refusé', () => expect(associatesError([{ ...two[0]!, contribution: 605_000 }, { ...two[1]!, contribution: 395_000 }], 1_000_000, 10_000, 'SARL')).not.toBeNull());
  it('parts numérotées à la suite', () => {
    const s = shareAllocation(two, 10_000);
    expect(s.map(a => [a.parts, a.from, a.to])).toEqual([[60, 1, 60], [40, 61, 100]]);
  });
  it('lecture sûre', () => { expect(parseAssociates(JSON.stringify(two))).toHaveLength(2); expect(parseAssociates('{')).toBeNull(); });
});
