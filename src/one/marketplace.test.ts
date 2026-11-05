import { describe, expect, it } from 'vitest';
import { productError, serviceError } from './marketplace';

const s = { title: 'Rédaction de statuts SARL', description: 'Statuts complets adaptés à ton projet.', price: 50000, delayDays: 3 };
describe('place de marché', () => {
  it('accepte une prestation valide', () => expect(serviceError(s)).toBeNull());
  it('refuse un prix sous 1 000 FCFA', () => expect(serviceError({ ...s, price: 500 })).toMatch(/1 000/));
  it('refuse un délai de 0 jour', () => expect(serviceError({ ...s, delayDays: 0 })).toMatch(/Délai/));
  it('accepte un produit sans prix', () => expect(productError({ name: 'Attiéké', description: '', price: null })).toBeNull());
  it('refuse un prix négatif', () => expect(productError({ name: 'Attiéké', description: '', price: -1 })).toMatch(/Prix/));
});
