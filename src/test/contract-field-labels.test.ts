import { describe, expect, it } from 'vitest';
import { fieldLabel } from '@/one/contractLibrary';

describe('libellés des champs de contrat', () => {
  it('nomme les parties en clair', () => {
    expect(fieldLabel('partie_a_nom')).toBe('Nom — partie A');
    expect(fieldLabel('partie_b_rc')).toBe('N° RCCM — partie B');
    expect(fieldLabel('date_effet')).toBe('Date d’effet');
    expect(fieldLabel('ville_signature')).toBe('Ville de signature');
    expect(fieldLabel('objet_discussions')).toBe('Objet de discussions');
  });
  it('rétablit les accents et garde le FCFA', () => {
    expect(fieldLabel('duree_confidentialite')).toBe('Durée confidentialité');
    expect(fieldLabel('salaire_brut_fcfa')).toBe('Salaire brut (FCFA)');
    expect(fieldLabel('delai_remede_jours')).toBe('Délai remède jours');
  });
});
