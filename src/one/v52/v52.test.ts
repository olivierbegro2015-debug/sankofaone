// Acceptance tests of the V5.2 complement (AT-xx refer to § 16 of the specification).
import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { FORBIDDEN_WORDING, PRECHECK_NOTICE, STATE_LABEL, precheckAllowsSubmission, runPrecheck } from './precheck';
import { claimProofError, referenceKey, relationError } from './existingCompany';
import { deadlinesConfidence, taxEvidenceName, taxProfileError, taxReviewError } from './taxProfile';
import { PROCEDURE_STATUS, egufeCanSubmit, parseEgufeMode, procedureStatus } from './egufe';
import { buildPortableDossier, linkedDocumentIds } from './portableDossier.server';
import { submitBlockers } from '../v5/express';
import type { DocumentItem, RecordItem } from '../types';

const doc = (id: string, checksum = `sum-${id}`, category = 'Identité'): DocumentItem => ({ id, businessId: 'b', name: `${id}.pdf`, category, mimeType: 'application/pdf', size: 10, checksum, version: 1, createdAt: '2026-11-01' });
const rec = (data: Record<string, string | number | boolean>): RecordItem => ({ id: 'r1', businessId: 'b', kind: 'formalizations', title: 'Création · Test', status: 'DRAFT', createdAt: '', updatedAt: '', data });
const ID = '11111111-1111-1111-1111-111111111111';
const full = { companyName: 'Awa Services', activity: 'Conseil', address: 'Cocody', manager: 'Awa Koné', legalForm: 'SARLU', capital: '1000000', identityDocumentId: ID };

describe('PreCheck', () => {
  it('AT-02 : une pièce manquante est une anomalie qui dit quoi fournir', () => {
    const r = runPrecheck({ record: rec({ ...full, identityDocumentId: '' }), businessLegalForm: 'SARLU', country: 'CI', documents: [] });
    expect(r.state).toBe('INCOMPLETE');
    const a = r.anomalies.find(x => x.field === 'identityDocumentId')!;
    expect(a.severity).toBe('MAJOR');
    expect(a.fix.length).toBeGreaterThan(5);
  });
  it('AT-03 : un dossier prêt n’affiche jamais « validé CEPICI »', () => {
    const r = runPrecheck({ record: rec(full), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID)] });
    expect(r.state).toBe('READY_INTERNAL');
    const text = [STATE_LABEL[r.state], PRECHECK_NOTICE.replace(/ni validation, ni acceptation, ni agrément du CEPICI/, ''), ...r.anomalies.flatMap(a => [a.message, a.fix])].join(' ');
    expect(text).not.toMatch(FORBIDDEN_WORDING);
    expect(STATE_LABEL.READY_INTERNAL).toMatch(/contrôle interne Sankofa/);
  });
  it('un dossier prêt est accepté par les règles d’envoi existantes', () => {
    for (const [country, form] of [['CI', 'SARLU'], ['SN', 'SARL'], ['FR', 'SARL']] as const) {
      const r = runPrecheck({ record: rec({ ...full, legalForm: form }), businessLegalForm: form, country, documents: [doc(ID)] });
      if (r.state === 'READY_INTERNAL') expect(submitBlockers(rec({ ...full, legalForm: form }), form, [doc(ID)])).toEqual([]);
    }
  });
  it('bloque un dossier préparé par quelqu’un qui n’est pas le dirigeant, ou avec une pièce expirée', () => {
    expect(runPrecheck({ record: rec(full), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID)], actorRole: 'ASSISTANT' }).state).toBe('BLOCKED');
    expect(runPrecheck({ record: rec({ ...full, identityExpiryDate: '2020-01-01' }), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID)] }).state).toBe('BLOCKED');
    expect(precheckAllowsSubmission('BLOCKED')).toBe(false);
    expect(precheckAllowsSubmission('READY_INTERNAL')).toBe(true);
  });
  it('signale un même fichier utilisé pour deux pièces sans le supprimer', () => {
    const SEAT = '22222222-2222-2222-2222-222222222222';
    const r = runPrecheck({ record: rec({ ...full, seatDocumentId: SEAT }), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID, 'same'), doc(SEAT, 'same', 'Juridique')] });
    expect(r.anomalies.some(a => a.ruleId === 'PC-DOC-DUPLICATE' && a.severity === 'MINOR')).toBe(true);
  });
  it('ne dit jamais que le nom est disponible', () => {
    const r = runPrecheck({ record: rec(full), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID)] });
    expect(r.anomalies.find(a => a.ruleId === 'PC-NAME-INFO')!.message).toMatch(/n’est pas vérifiée/);
  });
});

describe('Entreprise existante', () => {
  it('AT-06 : un mandataire sans mandat écrit n’obtient pas l’administration', () => {
    expect(relationError('MANDATAIRE', '')).not.toBeNull();
    expect(relationError('SALARIE_DELEGUE', undefined)).not.toBeNull();
    expect(relationError('DIRIGEANT', null)).toBeNull();
    expect(relationError('MANDATAIRE', 'doc-1')).toBeNull();
    expect(relationError('AMI', null)).not.toBeNull();
    expect(claimProofError({ relation: 'MANDATAIRE' }, {})).not.toBeNull();
    expect(claimProofError({ relation: 'MANDATAIRE' }, { mandateChecked: true })).toBeNull();
  });
  it('AT-07 : un même numéro revendiqué deux fois exige un arbitrage', () => {
    expect(referenceKey('CI', 'ci-abj-2024-b-12 345')).toBe(referenceKey('ci', 'CI ABJ 2024 B 12345'));
    expect(referenceKey('CI', 'X1')).not.toBe(referenceKey('SN', 'X1'));
    expect(claimProofError({ conflict: true, relation: 'DIRIGEANT' }, {})).toMatch(/Litige/);
    expect(claimProofError({ conflict: true, relation: 'DIRIGEANT' }, { conflictResolved: true })).toBeNull();
  });
});

describe('Profil fiscal', () => {
  it('AT-10 / AT-11 : sans profil vérifié, les échéances restent indicatives', () => {
    expect(deadlinesConfidence(undefined)).toBe('INDICATIVE');
    expect(deadlinesConfidence('NOT_SET')).toBe('INDICATIVE');
    expect(deadlinesConfidence('TO_REVIEW')).toBe('INDICATIVE');
    expect(deadlinesConfidence('IN_PROGRESS')).toBe('INDICATIVE');
    expect(deadlinesConfidence('VALIDATED')).toBe('VERIFIED');
  });
  it('AT-13 : la DFE n’est demandée qu’en Côte d’Ivoire', () => {
    expect(taxEvidenceName('CI')).toMatch(/DFE/);
    expect(taxEvidenceName('SN')).not.toMatch(/DFE/);
    expect(taxEvidenceName('GH')).not.toMatch(/DFE/);
  });
  it('un profil exige un justificatif ; la vérification exige un contrôle documenté', () => {
    expect(taxProfileError({ taxpayerId: '1234567A' })).not.toBeNull();
    expect(taxProfileError({ taxpayerId: '1234567A', evidenceDocumentId: 'd' })).toBeNull();
    expect(taxProfileError({ taxpayerId: '1234567A', evidenceDocumentId: 'd', effectiveOn: '2999-01-01' })).not.toBeNull();
    expect(taxReviewError('IN_PROGRESS', { decision: 'VALIDATED', source: 'Centre des impôts' })).not.toBeNull();
    expect(taxReviewError('IN_PROGRESS', { decision: 'VALIDATED', source: 'Centre des impôts', authenticityConfirmed: true })).toBeNull();
    expect(taxReviewError('IN_PROGRESS', { decision: 'TO_REVIEW', note: '' })).not.toBeNull();
    expect(taxReviewError('VALIDATED', { decision: 'TO_REVIEW', note: 'Régime différent' })).not.toBeNull();
  });
});

describe('Connect / e-GUFE', () => {
  it('AT-14 : désactivé par défaut, aucun envoi sans habilitation', () => {
    expect(parseEgufeMode(undefined)).toBe('OFF');
    expect(parseEgufeMode('LIVE')).toBe('OFF');
    expect(egufeCanSubmit('OFF', true)).toBe(false);
    expect(egufeCanSubmit('SANDBOX', true)).toBe(false);
    expect(egufeCanSubmit('LIVE_AUTHORIZED', false)).toBe(false);
  });
  it('AT-15 / V52-038 : aucun statut officiel sans référence probante', () => {
    expect(procedureStatus('DRAFT', {}, true).authority).toBeNull();
    expect(procedureStatus('APPROVED', {}, true).authority).toBeNull();
    expect(procedureStatus('OFFICIAL_PROOF_RECORDED', {}, true).authority).toBeNull();
    expect(procedureStatus('OFFICIAL_PROOF_RECORDED', { officialReference: 'R', officialChecksum: 'h' }, true).authority).toBe('OFFICIAL_ACT_ISSUED');
    expect(PROCEDURE_STATUS.EXPORTED.official).toBe(false);
    expect(PROCEDURE_STATUS.PRECHECK_READY.official).toBe(false);
  });
});

describe('Dossier portable', () => {
  it('AT-29 : l’archive contient l’inventaire des pièces avec des empreintes cohérentes', async () => {
    const bytes = new TextEncoder().encode('piece-identite');
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    const db = {
      from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: [{ id: ID, name: 'cni.pdf', category: 'Identité', mime_type: 'application/pdf', size: bytes.length, checksum: hash, version: 1, created_at: '2026-11-01', storage_path: 'p' }] }) }) }) }),
      storage: { from: () => ({ download: async () => ({ data: { arrayBuffer: async () => bytes.buffer.slice(0) } }) }) },
    };
    const result = runPrecheck({ record: rec(full), businessLegalForm: 'SARLU', country: 'CI', documents: [doc(ID, hash)] });
    const out = await buildPortableDossier(db, { id: 'b', name: 'Awa', country: 'CI', legal_form: 'SARLU' }, { id: 'r1', title: 'Création', status: 'DRAFT', data: full }, result);
    const zip = new PizZip(Uint8Array.from(atob(out.base64), c => c.charCodeAt(0)));
    for (const f of ['manifest.json', 'company.json', 'persons.json', 'document-index.json', 'precheck-report.pdf']) expect(zip.file(f)).not.toBeNull();
    const index = JSON.parse(zip.file('document-index.json')!.asText());
    expect(index[0].sha256).toBe(hash);
    expect(index[0].status).toBe('NOT_OFFICIAL');
    const manifest = JSON.parse(zip.file('manifest.json')!.asText());
    expect(manifest.status.official).toBe(false);
    expect(manifest.status.sankofa).toBe('DRAFT');
    expect(manifest.files.some((f: { path: string }) => f.path === index[0].path)).toBe(true);
    expect(linkedDocumentIds({ identityDocumentId: ID, other: ID, note: 'x' })).toEqual([ID]);
  });
});
import { runPrecheck as rp } from './precheck';
describe('PreCheck : données des actes et activités réglementées', () => {
  const rec = (data: Record<string, unknown>) => ({ id: 'r', businessId: 'b', kind: 'formalizations', title: 't', status: 'DRAFT', createdAt: '', updatedAt: '', data: { companyName: 'X', activity: 'Commerce', address: 'A', manager: 'M', legalForm: 'SARL', ...data } }) as never;
  const ids = (data: Record<string, unknown>, country = 'CI') => rp({ record: rec(data), businessLegalForm: String(data['legalForm'] ?? 'SARL'), country, documents: [] }).anomalies.map(a => a.ruleId);
  it('SARL sans capital ni associés : signalée avant génération', () => { const r = ids({}); expect(r).toContain('PC-CAPITAL-01'); expect(r).toContain('PC-ASSOC-01'); });
  it('associés cohérents : plus d’anomalie associés', () => expect(ids({ capital: '1000000', shareValue: '10000', associates: JSON.stringify([{ name: 'Awa', address: 'a', contribution: 600000 }, { name: 'Yao', address: 'b', contribution: 400000 }]) })).not.toContain('PC-ASSOC-01'));
  it('banque en SARL : bloquée', () => expect(rp({ record: rec({ activity: 'Banque' }), businessLegalForm: 'SARL', country: 'SN', documents: [] }).state).toBe('BLOCKED'));
  it('pharmacie : pièces réglementées listées', () => expect(ids({ activity: 'Pharmacie' })).toContain('PC-REG-PHARMACIE'));
});
