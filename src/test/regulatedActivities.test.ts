import { describe, it, expect } from 'vitest';
import { regulatedRequirements, regulatedFormError } from '@/one/regulatedActivities';
describe('activités réglementées', () => {
  it('activité ordinaire : aucune pièce', () => expect(regulatedRequirements('Vente de vêtements', 'CI', 'SARL')).toEqual([]));
  it('pharmacie : diplôme et autorisation', () => { const r = regulatedRequirements('Pharmacie d’officine', 'CI', 'SARL'); expect(r[0]!.category).toBe('PHARMACIE'); expect(r[0]!.pieces.join()).toMatch(/Diplôme de pharmacien/); });
  it('banque UMOA en SARL : refusée', () => expect(regulatedFormError('Banque commerciale', 'CI', 'SARL')).toMatch(/SA/));
  it('banque UMOA en SA : acceptée, agrément Commission bancaire', () => { expect(regulatedFormError('Banque', 'SN', 'SA')).toBeNull(); expect(regulatedRequirements('Banque', 'SN', 'SA')[0]!.pieces[0]).toMatch(/Commission bancaire/); });
  it('banque CEMAC : agrément COBAC', () => expect(regulatedRequirements('Banque', 'CM', 'SA')[0]!.pieces[0]).toMatch(/COBAC/));
  it('assurance CIMA en SAS : refusée', () => expect(regulatedFormError('Assurance automobile', 'GA', 'SAS')).toMatch(/CIMA/));
  it('microfinance UMOA en SARL : acceptée, pas classée banque', () => { const r = regulatedRequirements('Microfinance', 'CI', 'SARL'); expect(r.map(x => x.category)).toEqual(['MICROFINANCE']); expect(r[0]!.formError).toBeNull(); });
  it('microfinance UMOA en SAS : refusée', () => expect(regulatedFormError('microcrédit', 'BF', 'SAS')).not.toBeNull());
  it('entreprise individuelle : pièces au nom de l’entrepreneur', () => expect(regulatedRequirements('Gardiennage', 'CI', 'EI')[0]!.pieces.join()).toMatch(/de l’entrepreneur/));
  it('société de santé : professionnel associé ou dirigeant', () => expect(regulatedRequirements('Clinique', 'CI', 'SARL')[0]!.pieces.join()).toMatch(/associé ou dirigeant/));
  it('hors OHADA : liste à confirmer, aucune règle UMOA', () => { const r = regulatedRequirements('Banque', 'GH', 'SARL'); expect(r[0]!.formError).toBeNull(); expect(r[0]!.pieces.join()).toMatch(/à confirmer/); });
});
