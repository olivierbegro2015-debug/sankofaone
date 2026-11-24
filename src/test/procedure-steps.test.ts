import { describe, expect, it } from 'vitest';
import { procedureInputError, proceduresOffered } from '@/one/procedureSteps';

const verified = { step: 'DGI', status: 'VERIFIED', note: 'Pièce contrôlée auprès du service émetteur', source: 'https://www.dgi.gouv.ci/', documentId: 'proof', reference: 'TEST-ONLY', issueDate: '2026-11-20', authenticityConfirmed: true };
describe('Démarches après immatriculation', () => {
  it('attend la preuve officielle de création', () => {
    expect(proceduresOffered('CI', { status: 'DEPOSIT_REPORTED', data: {} })).toBe(false);
    expect(proceduresOffered('CI', { status: 'OFFICIAL_PROOF_RECORDED', data: {} })).toBe(true);
  });
  it('ne transpose pas les démarches ivoiriennes aux autres pays', () => {
    expect(proceduresOffered('SN', { status: 'OFFICIAL_PROOF_RECORDED', data: {} })).toBe(false);
  });
  it('ne crée pas de dossier pour l’entreprenant ivoirien', () => {
    expect(proceduresOffered('CI', { status: 'OFFICIAL_PROOF_RECORDED', data: { origin: 'ENTREPRENANT_DECLARATION' } })).toBe(false);
  });
  it('ne valide jamais sans pièce liée à la bonne entreprise', () => {
    expect(procedureInputError(verified, false, '2026-11-24')).not.toBeNull();
  });
  it('demande la confirmation du contrôle même si une pièce existe', () => {
    expect(procedureInputError({ ...verified, authenticityConfirmed: false }, true, '2026-11-24')).not.toBeNull();
    expect(procedureInputError(verified, true, '2026-11-24')).toBeNull();
  });
  it('une pièce reçue reste une étape distincte de la validation', () => {
    expect(procedureInputError({ step: 'IDU', status: 'PROOF_RECEIVED', note: 'Pièce reçue' }, true, '2026-11-24')).toBeNull();
  });
  it('une non-applicabilité exige un motif et une source', () => {
    expect(procedureInputError({ step: 'CNPS', status: 'NOT_APPLICABLE', note: 'Sans salarié' }, false, '2026-11-24')).not.toBeNull();
    expect(procedureInputError({ step: 'CNPS', status: 'NOT_APPLICABLE', note: 'Régime examiné : pas de démarche dans ce cas', source: 'https://www.cnps.ci/' }, false, '2026-11-24')).toBeNull();
  });
  it('refuse une date future ou inexistante', () => {
    expect(procedureInputError({ ...verified, issueDate: '2026-11-25' }, true, '2026-11-24')).not.toBeNull();
    expect(procedureInputError({ ...verified, issueDate: '2026-02-30' }, true, '2026-11-24')).not.toBeNull();
  });
});