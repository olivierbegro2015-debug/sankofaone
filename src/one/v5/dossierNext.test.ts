import { describe, expect, it } from 'vitest';
import { dossierNext, dossierStep } from './dossierNext';
import { ENTREPRENANT_ORIGIN } from '../entrepreneurStatus';
import type { DocumentItem, RecordItem } from '../types';

const rec = (status: string, data: Record<string, unknown> = {}) => ({ id: 'r1', kind: 'formalizations', status, title: 'Ma SARL', data, createdAt: '', updatedAt: '' }) as unknown as RecordItem;
const idDoc = { id: 'doc1', category: 'Identité' } as DocumentItem;
const full = { companyName: 'X', activity: 'Commerce', address: 'Abidjan', manager: 'Awa', legalForm: 'SARL', identityDocumentId: 'doc1' };

describe('Lot 5 « Mes dossiers » : étape et prochaine action', () => {
  it('l’entreprise n’est dite créée qu’avec la preuve officielle', () => {
    expect(dossierStep('DEPOSIT_REPORTED')).toMatchObject({ number: 4, finished: false });
    expect(dossierStep('OFFICIAL_PROOF_RECORDED').finished).toBe(true);
    expect(dossierNext(rec('DEPOSIT_REPORTED'), 'SARL', []).reason).not.toMatch(/est créée/);
    expect(dossierNext(rec('OFFICIAL_PROOF_RECORDED'), 'SARL', []).reason).toMatch(/est créée/);
  });
  it('même façon de compter que le suivi : brouillon 1, contrôle 2, dépôt 3, preuve 4', () => {
    expect(['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED'].map(s => dossierStep(s).number)).toEqual([1, 2, 3, 4]);
  });
  it('brouillon sans pièce d’identité : ajouter la CNI', () => { expect(dossierNext(rec('DRAFT', { ...full, identityDocumentId: '' }), 'SARL', [idDoc]).id).toBe('identity'); });
  it('brouillon complet : envoyer', () => { expect(dossierNext(rec('DRAFT', full), 'SARL', [idDoc]).id).toBe('submit'); });
  it('renvoyé par l’équipe : la demande est montrée', () => {
    const n = dossierNext(rec('DRAFT', { ...full, reviewType: 'HUMAN', reviewNote: 'CNI illisible' }), 'SARL', [idDoc]);
    expect(n).toMatchObject({ id: 'fix', target: 'create', initialStep: 2 });
    expect(n.reason).toContain('CNI illisible');
  });
  it('en contrôle : rien à faire', () => { expect(dossierNext(rec('IN_REVIEW', full), 'SARL', [idDoc]).target).toBe('wait'); });
  it('le justificatif entreprenant ouvre la page de création avec son formulaire de dépôt', () => {
    expect(dossierNext(rec('APPROVED', { origin: ENTREPRENANT_ORIGIN }), 'ENTREPRENANT', [])).toMatchObject({ id: 'receipt', target: 'create' });
    expect(dossierNext(rec('DEPOSIT_REPORTED'), 'SARL', [])).toMatchObject({ id: 'certificate', target: 'certificate' });
  });
  it('dépôt signalé : ajouter le certificat, puis attendre une fois envoyé', () => {
    expect(dossierNext(rec('DEPOSIT_REPORTED'), 'SARL', []).target).toBe('certificate');
    expect(dossierNext(rec('DEPOSIT_REPORTED', { certificateDocumentId: 'c' }), 'SARL', []).target).toBe('wait');
  });
});
