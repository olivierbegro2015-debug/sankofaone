// CDC e-Entreprenant — orientation rules (T01–T05, T16), pieces (T03), statuses (T10, T14), mode A only.
import { describe, expect, it } from 'vitest';
import { ENTREPRENANT_RULESET, NATIONAL_CONFIGS, canPrepare, entreprenantStatus, qualifyEntreprenant, sanitizeAnswers, type Answers } from './entrepreneurStatus';
import { effectiveMode, integrationMode } from './ciEEntreprenant';
import { entreprenantPieces, submitBlockers } from './v5/express';
import { formalizationNextAction } from './compliance';

const base: Answers = { country: 'CI', activity: 'Vente de pagnes', solo: 'ALONE', revenue: 3_000_000, regulated: 'NO' };

describe('orientation entreprenant', () => {
  it('T01 · personne seule, activité non réglementée, CI : proposition conditionnelle', () => {
    const q = qualifyEntreprenant(base);
    expect(q.outcome).toBe('POTENTIAL');
    expect(q.title).toBe('Statut d’entreprenant — à confirmer');
    expect(q.reserves).toContain('Cette orientation ne constitue ni une déclaration officielle ni une autorisation d’exercer.');
    expect(canPrepare(q)).toBe(true);
  });
  it('T02 · deux associés : pas d’entreprenant, parcours société', () => {
    const q = qualifyEntreprenant({ ...base, solo: 'PARTNERS' });
    expect(q.outcome).toBe('OTHER_PATH');
    expect(q.alternatives.map(a => a.form)).toEqual(['SARL', 'SAS', 'SCOOPS']);
    expect(canPrepare(q)).toBe(false);
  });
  it('T03 · activité réglementée : vérification et autorisation exigée', () => {
    expect(qualifyEntreprenant({ ...base, regulated: 'YES' }).outcome).toBe('REVIEW');
    expect(qualifyEntreprenant({ ...base, activity: 'Pharmacie de quartier' }).outcome).toBe('REVIEW');
    const data = { qualification: { answers: { ...base, regulated: 'YES' } }, companyName: 'X', activity: 'X', address: 'X', manager: 'X', contact: '+225 07 00 00 00 00', legalForm: 'ENTREPRENANT', identityDocumentId: 'd1' };
    const docs = [{ id: 'd1', category: 'Identité' }] as never;
    expect(entreprenantPieces(data, docs).find(p => p.key === 'authorizationDocumentId')?.status).toBe('TO_PROVIDE');
    expect(submitBlockers({ status: 'DRAFT', data } as never, 'ENTREPRENANT', docs)).toEqual(['Ajoute l’autorisation d’exercer ton activité.']);
  });
  it('T04 · CA inconnu : « vérification nécessaire », jamais éligible d’office', () => {
    const q = qualifyEntreprenant({ ...base, revenue: 'UNKNOWN' });
    expect(q.outcome).toBe('REVIEW');
    expect(q.title).toBe('Statut d’entreprenant — vérification nécessaire');
  });
  it('T05 · pays hors OHADA : aucun statut OHADA proposé', () => {
    const q = qualifyEntreprenant({ ...base, country: 'GH' });
    expect(q.outcome).toBe('OTHER_PATH');
    const { title, reasons, reserves, alternatives } = q;
    expect(JSON.stringify({ title, reasons, reserves, alternatives })).not.toMatch(/OHADA|entreprenant/i);
  });
  it('OHADA sans configuration nationale validée : pas de dossier entreprenant', () => {
    expect(qualifyEntreprenant({ ...base, country: 'SN' }).outcome).toBe('NOT_CONFIGURED');
  });
  it('T16 · le résultat porte la version de règles appliquée', () => {
    expect(qualifyEntreprenant(base).ruleset).toBe(ENTREPRENANT_RULESET);
  });
  it('n’accepte que les cinq réponses connues', () => {
    expect(sanitizeAnswers({ ...base, revenue: -1 })).toBeNull();
    expect(sanitizeAnswers({ ...base, solo: 'MAYBE' })).toBeNull();
    expect(sanitizeAnswers({ ...base, extra: 'x' })).toEqual(base);
  });
  it('les seules pièces bloquantes sont l’identité (et l’autorisation exigée)', () => {
    const pieces = entreprenantPieces({ maritalStatus: 'MARRIED' }, []);
    expect(pieces.filter(p => p.status === 'TO_PROVIDE').map(p => p.key)).toEqual(['identityDocumentId']);
    expect(pieces.map(p => p.key)).toEqual(['identityDocumentId', 'residenceDocumentId', 'marriageDocumentId', 'criminalRecordDocumentId']);
  });
});

describe('mode A et statuts séparés', () => {
  it('le mode par défaut est la redirection ; aucune API sans drapeau, identifiants et convention', () => {
    expect(integrationMode('CI')).toBe('REDIRECT');
    expect(integrationMode('CI', { credentials: true, conventionReference: 'CONV-1' })).toBe('REDIRECT'); // drapeau serveur désactivé
    expect(effectiveMode('CI', { credentials: true, conventionReference: 'CONV-1' })).toBe('REDIRECT');
    expect(integrationMode('SN')).toBe('NONE');
  });
  it('T10 · redirigé n’est jamais « déposé » ; T14 · justificatif importé = non vérifié', () => {
    expect(entreprenantStatus('APPROVED', { redirectedAt: '2026-11-11' })).toMatchObject({ sankofa: 'Redirigé vers le site officiel', official: 'NONE', officialLabel: 'Aucune déclaration officielle confirmée' });
    expect(entreprenantStatus('APPROVED', { redirectedAt: 'x', receiptDocumentId: 'd' })).toMatchObject({ official: 'RECEIVED', officialLabel: 'Justificatif reçu, non vérifié' });
    expect(entreprenantStatus('OFFICIAL_PROOF_RECORDED', {}).official).toBe('VERIFIED');
  });
  it('après validation interne, seule la preuve contrôlée par l’équipe suit (pas de dépôt Sankofa)', () => {
    expect(formalizationNextAction('APPROVED', 'ENTREPRENANT_DECLARATION')).toBe('OFFICIAL_PROOF_RECORDED');
    expect(formalizationNextAction('IN_REVIEW', 'ENTREPRENANT_DECLARATION')).toBeNull();
  });
});

describe('sources juridiques Côte d’Ivoire (décret n° 2017-409)', () => {
  const ci = NATIONAL_CONFIGS['CI']!;
  it('désigne Côte d’Ivoire PME, son site officiel et l’attestation de déclaration', () => {
    expect(ci.authority).toContain('décret n° 2017-409');
    expect(ci.officialUrl).toBe('https://cipme.ci/');
    expect(ci.receiptName).toBe('attestation de déclaration');
    expect(ci.legalBasis.map(r => r.url)).not.toContain('https://www.commerce.gouv.ci/decret-sur-le-statut-de-lentreprenant/'); // page disparue (404)
  });
  it('cite le décret sur sa source primaire et garde les points incertains signalés', () => {
    expect(ci.legalBasis.filter(r => r.ref.startsWith('Décret n° 2017-409')).every(r => r.source === 'PRIMARY' && r.url.startsWith('https://pme.gouv.ci/'))).toBe(true);
    expect(ci.legalBasis.find(r => r.ref.includes('2024-381'))).toMatchObject({ status: 'TO_CONFIRM', source: 'SECONDARY' });
    expect(ci.uncertainties.some(u => u.includes('30, 20 ou 10 millions') && u.includes('60, 40 ou 30 millions'))).toBe(true);
    expect(ci.revenueThresholds).toBeNull();
  });
  it('au-delà de 10 millions FCFA, vérification seulement, jamais d’exclusion', () => {
    expect(qualifyEntreprenant({ ...base, revenue: 10_000_000 }).outcome).toBe('POTENTIAL');
    expect(qualifyEntreprenant({ ...base, revenue: 25_000_000 }).outcome).toBe('REVIEW');
    expect(canPrepare(qualifyEntreprenant({ ...base, revenue: 80_000_000 }))).toBe(true);
  });
  it('exige un téléphone personnel avant l’envoi (art. 2)', () => {
    const data = { qualification: { answers: base }, companyName: 'X', activity: 'X', address: 'X', manager: 'X', contact: 'awa@example.com', legalForm: 'ENTREPRENANT', identityDocumentId: 'd1' };
    const docs = [{ id: 'd1', category: 'Identité' }] as never;
    expect(submitBlockers({ status: 'DRAFT', data } as never, 'ENTREPRENANT', docs)).toEqual(['Indique ton numéro de téléphone personnel, à ton nom.']);
    expect(submitBlockers({ status: 'DRAFT', data: { ...data, contact: '07 00 00 00 00' } } as never, 'ENTREPRENANT', docs)).toEqual([]);
  });
});
