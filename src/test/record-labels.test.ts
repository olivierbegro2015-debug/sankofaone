import { describe, expect, it } from 'vitest';
import { recordFieldLabel } from '@/one/recordLabels';

describe('libellés du détail d’un dossier', () => {
  it('un contrat de prestation garde les libellés de son formulaire', () => {
    const data = { template: 'SERVICES', price: 1500000 };
    expect(recordFieldLabel('contracts', 'price', {}, data)).toBe('Prix (FCFA)');
    expect(recordFieldLabel('contracts', 'scope', {}, data)).toBe('Description des prestations');
  });
  it('« Prix de cession » reste réservé aux modifications du registre légal', () => {
    expect(recordFieldLabel('registry', 'price', {})).toBe('Prix de cession (FCFA)');
    expect(recordFieldLabel('contracts', 'price', {}, { template: 'SERVICES' })).not.toContain('cession');
  });
});
