import { describe, expect, it } from 'vitest';
import { dossierChecks, evidenceError, formalizationNextAction , submissionDelay } from '../one/compliance';
import { COUNTRIES, NATIONAL_FORMALIZATION } from '../one/countries';
import type { Business, DocumentItem, RecordItem } from '../one/types';
const business: Business = { id: 'b', name: 'Entreprise', legalForm: 'SARL', country: 'CI', activity: 'Conseil', city: 'Abidjan', status: 'DRAFT', role: 'OWNER' };
const record: RecordItem = { id: 'r', businessId: 'b', kind: 'formalizations', title: 'Création', status: 'DRAFT', createdAt: '', updatedAt: '', data: { companyName: 'Entreprise', legalForm: 'SARL', activity: 'Conseil', address: 'Abidjan', manager: 'Dirigeant', identityDocumentId: 'id', seatDocumentId: 'seat', constitutionDocumentId: 'statuts' } };
const documents = ['id', 'seat', 'statuts'].map(id => ({ id, category: 'Entreprise' } as DocumentItem));
describe('Formalization preparation and external evidence', () => {
  it('requires dossier-linked supporting pieces rather than any business document', () => {
    expect(dossierChecks(business, record, documents).every(check => check.ok)).toBe(true);
    expect(dossierChecks(business, record, []).filter(check => !check.ok).map(check => check.key)).toEqual(['identityDocumentId']);
  });
  it('does not treat a generated dossier as a source supporting piece', () => {
    expect(dossierChecks(business, record, documents.map(document => ({ ...document, category: 'Formalisation' }))).find(check => check.key === 'identityDocumentId')?.ok).toBe(false);
  });
  it('does not require company statutes for an individual enterprise', () => {
    const checks = dossierChecks({ ...business, legalForm: 'EI' }, { ...record, data: { ...record.data, legalForm: 'EI' } }, documents.slice(0, 2));
    expect(checks.every(check => check.ok)).toBe(true);
    expect(checks.some(check => check.key === 'constitutionDocumentId')).toBe(false);
  });
  it('delais de depot selon pieces manquantes', () => {
    const base = { legalForm: 'SARL', identityDocumentId: 'i' };
    expect(submissionDelay({ ...base, seatDocumentId: 's', constitutionDocumentId: 'c', criminalRecordDocumentId: 'r', residenceDocumentId: 'd' }).hours).toBe(1);
    expect(submissionDelay({ ...base, criminalRecordDocumentId: 'r', residenceDocumentId: 'd' }).hours).toBe(12);
    expect(submissionDelay(base).hours).toBe(72);
    expect(submissionDelay(base).minHours).toBe(24);
    // No firm promise when a third party must deliver a missing piece; firm when only Sankofa's own drafting remains.
    expect(submissionDelay(base).indicative).toBe(true);
    expect(submissionDelay({ ...base, seatDocumentId: 's', criminalRecordDocumentId: 'r', residenceDocumentId: 'd' })).toMatchObject({ hours: 12, indicative: false });
    expect(submissionDelay({ ...base, seatDocumentId: 's', constitutionDocumentId: 'c', criminalRecordDocumentId: 'r', residenceDocumentId: 'd' }).indicative).toBe(false);
  });
  it('rejects a legal form different from the business profile', () => {
    expect(dossierChecks(business, { ...record, data: { ...record.data, legalForm: 'SAS' } }, documents).find(check => check.key === 'form')?.ok).toBe(false);
  });
  it.each(COUNTRIES)('has an explicit national context for $code', country => {
    expect(NATIONAL_FORMALIZATION[country.code]?.authority.length).toBeGreaterThan(0);
    expect(dossierChecks({ ...business, country: country.code }, record, documents)[0]?.ok).toBe(true);
  });
  it('confirms every African country authority with an https source', () => {
    for (const c of COUNTRIES) {
      expect(NATIONAL_FORMALIZATION[c.code]?.confirmed, c.code).toBe(true);
      expect(NATIONAL_FORMALIZATION[c.code]?.source, c.code).toMatch(/^https:\/\//);
    }
  });
  it('cannot skip review and deposit to record an official proof', () => {
    expect(evidenceError('DRAFT', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, true)).not.toBe('');
    expect(evidenceError('APPROVED', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, true)).not.toBe('');
    expect(formalizationNextAction('OFFICIAL_PROOF_RECORDED')).toBeNull();
  });
  it('requires mandate and depositor review to record a deposit', () => {
    expect(evidenceError('APPROVED', 'DEPOSIT_REPORTED', {}, true)).not.toBe('');
    expect(evidenceError('APPROVED', 'DEPOSIT_REPORTED', { mandateConfirmed: true }, true)).toBe('');
  });
  it('requires external source evidence and human authenticity review', () => {
    expect(evidenceError('DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED', {}, true)).not.toBe('');
    expect(evidenceError('DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, false)).not.toBe('');
    expect(evidenceError('DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED', { authenticityConfirmed: true }, true)).toBe('');
  });
});
describe('same preparation delay in every country (owner rule, 20 nov. 2026)', () => {
  it('OHADA countries use the same personal pieces as Côte d’Ivoire', async () => {
    const { submissionDelay } = await import('@/one/compliance');
    expect(submissionDelay({ seatDocumentId: 's', constitutionDocumentId: 'c' }, 'SN').label).toBe('24 à 72 heures');
  });
  it('outside OHADA no Ivorian personal piece is assumed: seat + statutes provided = 1 hour', async () => {
    const { submissionDelay } = await import('@/one/compliance');
    expect(submissionDelay({ seatDocumentId: 's', constitutionDocumentId: 'c' }, 'NG').label).toBe('1 heure');
    expect(submissionDelay({}, 'NG').label).toBe('12 heures');
  });
});
