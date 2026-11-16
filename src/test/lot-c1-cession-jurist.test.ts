// Lot C1 : vente de parts, validation obligatoire des modèles d'actes par un juriste local, accès des clients (dirigeant ou mandataire).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { OPEN_TYPES, appliedNotice, cessionAnswers, cessionDocuments, cessionEvents, cessionNeedsApproval, diagnose, nextStep } from '@/one/corporateChange';
import { actsFor, decisionRule } from '@/one/corporateActs';
import { templateFingerprint, templateStatus, templateVariants, templatesFor } from '@/one/actTemplates';
import { REVIEWER_RIGHTS } from '@/one/regulatoryRules';

const today = '2026-11-16';
const company = { name: 'TEST SARL', legalForm: 'SARL', country: 'CI', city: 'Abidjan' };
const base = { buyerKind: 'THIRD', rccm: 'CI-ABJ-2024-B-12345', totalParts: '100', nominal: '10000', statutesClause: 'NONE', sellerName: 'Awa Traoré', sellerParts: '40', buyerName: 'Koffi Yao', partsSold: '20', price: '300000', paymentTerms: 'PAID', effectiveDate: '2026-12-01' };
const value = (r: ReturnType<typeof cessionAnswers>) => { if ('error' in r) throw new Error(r.error); return r.value; };
const text = (acts: ReturnType<typeof actsFor>) => acts.flatMap(a => [a.heading, a.refs, ...a.sections.flat(), ...a.signers]).join('\n');

describe('Vente de parts', () => {
  it('ouverte aux SARL / SARLU de Côte d’Ivoire', () => {
    expect(OPEN_TYPES).toContain('CESSION');
    expect(diagnose('CESSION', { country: 'CI', legalForm: 'SARL' }, {}).ok).toBe(true);
    expect(diagnose('CESSION', { country: 'CI', legalForm: 'SA' }, {}).ok).toBe(false);
  });
  it('on ne vend pas plus de parts qu’on en a, ni à soi-même', () => {
    expect(cessionAnswers({ ...base, partsSold: '41' }, today)).toMatchObject({ step: 3 });
    expect(cessionAnswers({ ...base, buyerName: 'awa traoré' }, today)).toMatchObject({ step: 2 });
    expect(cessionAnswers({ ...base, nominal: '4000' }, today)).toMatchObject({ step: 1 });
  });
  it('accord des autres associés seulement pour une personne extérieure dans une SARL (art. 319)', () => {
    expect(cessionNeedsApproval({ buyerKind: 'THIRD' }, 'SARL')).toBe(true);
    expect(cessionNeedsApproval({ buyerKind: 'THIRD' }, 'SARLU')).toBe(false);
    expect(cessionNeedsApproval({ buyerKind: 'ASSOCIATE' }, 'SARL')).toBe(false);
    expect(cessionNeedsApproval({ buyerKind: 'FAMILY' }, 'SARL')).toBe(false);
  });
  it('actes pour une personne extérieure : notification, accord aux trois quarts hors parts du cédant, silence de 3 mois', () => {
    const v = value(cessionAnswers(base, today));
    expect(decisionRule('CESSION', v, company).majorities).toEqual(['approval', 'statutes']);
    const acts = actsFor('CESSION', v, company);
    expect(acts.map(a => a.key)).toEqual(['deed', 'notice', 'approval', 'decision', 'deposit', 'statutes']);
    const t = text(acts);
    expect(t).toMatch(/trois quarts des parts sociales, déduction faite des parts du cédant \(AUSCGIE art\. 319\)/);
    expect(t).toMatch(/trois \(3\) mois/);
    expect(t).toMatch(/art\. 317/);
    expect(t).toMatch(/300 000 FCFA/);
  });
  it('entre associés : libre sauf clause des statuts (art. 318), et rappel des statuts si une clause existe', () => {
    const v = value(cessionAnswers({ ...base, buyerKind: 'ASSOCIATE', buyerParts: '10', statutesClause: 'YES' }, today));
    const t = text(actsFor('CESSION', v, company));
    expect(t).toMatch(/est libre, à défaut de modalités prévues par les statuts ; toute cession faite en violation des clauses des statuts prises sur ce point est nulle \(AUSCGIE art\. 318\)/);
    expect(t).toMatch(/elles s’appliquent à la place/);
    expect(cessionEvents(v)[0]!.after).toBe('Awa Traoré : 20 parts ; Koffi Yao : 30 parts');
  });
  it('SARLU qui vend tout : l’acheteur devient associé unique', () => {
    const v = value(cessionAnswers({ ...base, sellerParts: '100', partsSold: '100' }, today));
    expect(text(actsFor('CESSION', v, { ...company, legalForm: 'SARLU' }))).toMatch(/devient l’associé unique/);
  });
  it('pièces et message', () => {
    expect(cessionDocuments({ buyerKind: 'THIRD' }, 'SARL').join(' ')).toMatch(/Accord des autres associés/);
    expect(cessionDocuments({ buyerKind: 'THIRD' }, 'SARLU').join(' ')).not.toMatch(/Accord des autres associés/);
    expect(appliedNotice('CESSION', value(cessionAnswers(base, today)))).toBe('Vente de parts inscrite : 20 parts de Awa Traoré à Koffi Yao.');
  });
});

describe('Validation obligatoire par un juriste local de Legalis Africa', () => {
  it('chaque modèle ouvert a des variantes d’exemple qui se rendent sans erreur', () => {
    for (const t of OPEN_TYPES) expect(templateVariants('CI', t).length).toBeGreaterThan(0);
  });
  it('empreinte stable, propre au pays et au type', async () => {
    const a = await templateFingerprint('CI', 'CAPITAL');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await templateFingerprint('CI', 'CAPITAL')).toBe(a);
    expect(await templateFingerprint('SN', 'CAPITAL')).not.toBe(a);
    expect(await templateFingerprint('CI', 'GERANT')).not.toBe(a);
  });
  it('seule la dernière décision sur l’empreinte actuelle compte', () => {
    const row = (decision: 'APPROVED' | 'CHANGES_REQUESTED', createdAt: string, fingerprint = 'f') => ({ country: 'CI', changeType: 'CAPITAL', fingerprint, decision, reviewerName: 'Juriste', comment: 'ok', createdAt });
    expect(templateStatus([], 'CI', 'CAPITAL', 'f').validated).toBe(false);
    expect(templateStatus([row('APPROVED', '2026-11-16T10:00:00Z')], 'CI', 'CAPITAL', 'f').validated).toBe(true);
    expect(templateStatus([row('APPROVED', '2026-11-16T10:00:00Z'), row('CHANGES_REQUESTED', '2026-11-16T11:00:00Z')], 'CI', 'CAPITAL', 'f').validated).toBe(false);
    expect(templateStatus([row('APPROVED', '2026-11-16T10:00:00Z', 'old')], 'CI', 'CAPITAL', 'f').validated).toBe(false);
  });
  it('modèles seulement pour les États OHADA, avec le droit du pays', () => {
    expect(templatesFor(['CI', 'GH']).every(t => t.country === 'CI')).toBe(true);
    const t = templateVariants('SN', 'GERANT').flatMap(v => v.acts).flatMap(a => a.sections.flat()).join(' ');
    expect(t).toMatch(/de droit sénégalais/); expect(t).not.toMatch(/ivoirien|Côte d’Ivoire/);
  });
  it('message au client tant que le modèle attend le juriste', () => {
    expect(nextStep({ status: 'QUOTED', paid: true, registryFee: 1, decisionDocumentId: null, templateValidated: false })).toMatch(/juriste de Legalis Africa/);
  });
  it('droit « modèles d’actes » et garde-fous de la base', () => {
    expect(REVIEWER_RIGHTS).toContain('acts');
    const sql = readFileSync('drizzle/migrations/0089_lot_c1_mandates_and_jurist_validation.sql', 'utf8');
    expect(sql).toMatch(/act template not validated by a local jurist/);
    expect(sql).toMatch(/only a designated local jurist for this country/);
    expect(sql).toMatch(/mandate not checked/);
    expect(sql).toMatch(/the requester cannot check their own mandate/);
  });
});

describe('Accès des clients', () => {
  const src = readFileSync('src/one/corporateChange.server.ts', 'utf8');
  it('entreprise immatriculée obligatoire (preuve officielle enregistrée)', () => { expect(src).toMatch(/OFFICIAL_PROOF_RECORDED/); expect(src).toMatch(/NOT_REGISTERED/); });
  it('un non-dirigeant doit joindre une procuration ou un mandat officiel', () => { expect(src).toMatch(/requester_role: mandatary \? 'MANDATARY' : 'OWNER'/); });
});
