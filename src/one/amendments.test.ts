import { describe, expect, it } from 'vitest';
import { amendmentError, AMENDMENTS } from './amendments';

describe('modifications statutaires', () => {
  it('couvre siège, capital, cession, gérant et dissolution', () => {
    expect(Object.keys(AMENDMENTS).sort()).toEqual(['CAPITAL', 'CESSION', 'DISSOLUTION', 'GERANT', 'SIEGE']);
  });
  it('refuse une augmentation qui ne dépasse pas le capital actuel', () => {
    expect(amendmentError({ amendmentType: 'CAPITAL', currentCapital: 1000000, newCapital: 1000000, method: 'numéraire' })).toMatch(/supérieur/);
    expect(amendmentError({ amendmentType: 'CAPITAL', currentCapital: 1000000, newCapital: 2000000, method: 'numéraire' })).toBeNull();
  });
  it('refuse une cession à soi-même', () => {
    expect(amendmentError({ amendmentType: 'CESSION', transferor: 'Awa', transferee: 'awa', sharesTransferred: 10, price: 50000 })).toMatch(/différents/);
  });
  it('exige les champs et une date valide', () => {
    expect(amendmentError({ amendmentType: 'SIEGE', newAddress: 'Cocody', effectiveDate: 'demain' })).toMatch(/date/);
    expect(amendmentError({ amendmentType: 'DISSOLUTION', reason: '', liquidator: 'X', effectiveDate: '2026-12-01' })).toMatch(/obligatoire/);
    expect(amendmentError({ amendmentType: 'XXX' })).toMatch(/invalide/);
  });
});
