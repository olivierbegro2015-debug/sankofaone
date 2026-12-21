import { countryName, countryPack } from './countries';
import type { Business, DocumentItem, RecordItem } from './types';
import { CLAIM_FIELDS, EXISTING_ORIGIN } from './existingRegistration';
import { ENTREPRENANT_FORM, ENTREPRENANT_ORIGIN, authorizationRequired, isPhoneNumber, personalPhoneRequired, type Answers } from './entrepreneurStatus';
/** Server-written entreprenant fields (qualification, summary hash, consent time, redirection, received receipt). */
export const ENTREPRENANT_SERVER_FIELDS = ['qualification', 'summaryHash', 'summaryVersion', 'submittedAt', 'transmissionConsentAt', 'redirectedAt', 'redirectUrl', 'receiptDocumentId', 'receiptReceivedAt'] as const;
/** Client-editable entreprenant fields (art. 62-63 pieces, honour declaration, separate transmission consent). */
export const ENTREPRENANT_CLIENT_FIELDS = ['maritalStatus', 'marriageDocumentId', 'authorizationDocumentId', 'honourDeclaration', 'transmissionConsent'] as const;

export const EVIDENCE_FIELDS = ['identityDocumentId', 'seatDocumentId', 'constitutionDocumentId', 'criminalRecordDocumentId', 'residenceDocumentId'] as const;
export const WORKFLOW_FIELDS = ['reviewNote', 'reviewPieces', 'reviewedBy', 'reviewedAt', 'nationalSource', 'nationalValidation', 'depositReference', 'depositDate', 'depositAuthority', 'depositDocumentId', 'depositRecordedBy', 'depositRecordedAt', 'officialReference', 'officialDocumentId', 'officialSource', 'officialDate', 'officialRecordedBy', 'officialRecordedAt', 'officialChecksum', 'officialVerificationNote', 'certificateDocumentId', 'certificateReceivedAt', 'proofScan', 'officialAuto', 'proofSpotCheck', 'proofSpotCheckNote', 'proofSpotCheckBy', 'proofSpotCheckAt', 'officialReferenceKey', ...CLAIM_FIELDS, ...ENTREPRENANT_SERVER_FIELDS];
export const FORMALIZATION_STAGES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'] as const;
export const formalizationStageLabels: Record<string, string> = {
  DRAFT: 'Demande préparée', IN_REVIEW: 'Contrôle des pièces', APPROVED: 'Dossier validé',
  DEPOSIT_REPORTED: 'Dépôt effectué', OFFICIAL_PROOF_RECORDED: 'Immatriculation réalisée',
};
// Only the client's national ID card is mandatory. Other pieces can be prepared by Sankofa,
// which lengthens the submission delay: non-personal pieces (seat, statutes) vs personal ones.
export const NON_PERSONAL_FIELDS = ['seatDocumentId', 'constitutionDocumentId'] as const;
export const PERSONAL_FIELDS = ['criminalRecordDocumentId', 'residenceDocumentId'] as const;
/** Optional birth certificate extract of the manager, stored as its own dossier field so the back office never guesses from a file name. */
export const BIRTH_EXTRACT_FIELD = 'birthExtractDocumentId';
export const evidenceLabels: Record<string, string> = {
  identityDocumentId: 'CNI ou passeport (obligatoire)', seatDocumentId: 'Justificatif du siège / bail',
  constitutionDocumentId: 'Statuts / acte constitutif', criminalRecordDocumentId: 'Extrait de casier judiciaire', residenceDocumentId: 'Certificat de résidence',
};
/** Pieces a third party must deliver (court, town hall, landlord): the delay then also depends on that third party. */
export const THIRD_PARTY_FIELDS = ['criminalRecordDocumentId', 'residenceDocumentId', 'seatDocumentId'] as const;
/** Personal pieces counted in the delay: OHADA RCCM pieces (casier, résidence) in OHADA states; outside OHADA only the
 * national list applies, so no Ivorian/OHADA personal piece is assumed. */
export const personalFieldsFor = (country = 'CI'): readonly string[] => (countryPack(country.toUpperCase())?.ohada ? PERSONAL_FIELDS : []);
export function submissionDelay(data: Record<string, unknown>, country = 'CI') {
  const required = (key: string) => key !== 'constitutionDocumentId' || data['legalForm'] !== 'EI';
  const missingPersonal = personalFieldsFor(country).filter(key => !data[key]);
  const missingOther = NON_PERSONAL_FIELDS.filter(key => required(key) && !data[key]);
  const missing = [...missingPersonal, ...missingOther];
  // Never a firm promise when a missing piece has to be delivered by someone else.
  const indicative = missing.some(key => (THIRD_PARTY_FIELDS as readonly string[]).includes(key));
  // Owner rule (18 nov. 2026): every piece = ready in 1 h; personal pieces but missing administrative ones = 12 h;
  // personal and administrative pieces missing = between 24 and 72 h (personal pieces alone missing: same band).
  if (missingPersonal.length) return { hours: 72, minHours: 24, label: '24 à 72 heures', indicative, missing };
  if (missingOther.length) return { hours: 12, minHours: 12, label: '12 heures', indicative, missing };
  return { hours: 1, minHours: 1, label: '1 heure', indicative: false, missing: [] as string[] };
}
/** Short sentence shown with an indicative delay. */
export const THIRD_PARTY_NOTE = 'À titre indicatif : une pièce manquante doit être délivrée par une autre administration ou par ton bailleur, le délai dépend aussi d’eux.';
/** Indicative time for the current step: Sankofa's own commitments; official bodies set their own delays. */
export function stageEstimate(status: string, data: Record<string, unknown>, country = 'CI'): string {
  if (status === 'DRAFT') return 'Dès que tu demandes le contrôle';
  if (status === 'IN_REVIEW') { const d = submissionDelay(data, country); return d.indicative ? `Dossier prêt en ${d.label} environ, selon la délivrance des pièces manquantes` : `Dossier prêt sous ${d.label}`; }
  if (status === 'APPROVED') return 'Dépôt auprès de l’organisme officiel à planifier';
  if (status === 'DEPOSIT_REPORTED') return 'Délai fixé par l’organisme officiel';
  return 'Démarche terminée';
}
export function dossierChecks(business: Business, record: RecordItem, documents: DocumentItem[]) {
  const fields = record.data;
  const linked = (key: string) => documents.some(document => document.id === fields[key] && document.category !== 'Formalisation');
  return [
    { key: 'country', label: `Pays : ${countryName(business.country)}`, ok: Boolean(countryPack(business.country)) },
    { key: 'identity', label: 'Dénomination, activité, siège et dirigeant déclarés', ok: ['companyName', 'activity', 'address', 'manager'].every(key => typeof fields[key] === 'string' && String(fields[key]).trim().length > 0) },
    { key: 'form', label: 'Forme juridique cohérente avec l’entreprise', ok: fields['legalForm'] === business.legalForm },
    { key: 'identityDocumentId', label: 'CNI ou passeport du client lié au dossier', ok: linked('identityDocumentId') },
    ...(business.legalForm === ENTREPRENANT_FORM ? [
      { key: 'qualification', label: 'Orientation entreprenant enregistrée (5 réponses)', ok: fields['origin'] === ENTREPRENANT_ORIGIN && Boolean(fields['qualification']) },
      ...(authorizationRequired((fields['qualification'] as { answers?: Answers } | undefined)?.answers) ? [{ key: 'authorizationDocumentId', label: 'Autorisation préalable d’exercer liée au dossier', ok: linked('authorizationDocumentId') }] : []),
      ...(personalPhoneRequired(business.country) ? [{ key: 'contact', label: 'Téléphone personnel du déclarant (décret n° 2017-409, art. 2)', ok: isPhoneNumber(fields['contact']) }] : []),
    ] : []),
  ];
}
/**
 * Préformalisation PF04.04 : taux « points remplis / points applicables ».
 * Rien d'applicable → pas de pourcentage inventé : le dossier part en relecture par l'équipe.
 */
export function completeness(checks: readonly { ok: boolean }[]): { done: number; total: number; pct: number | null; needsReview: boolean } {
  const total = checks.length, done = checks.filter(c => c.ok).length;
  return total === 0 ? { done: 0, total: 0, pct: null, needsReview: true } : { done, total, pct: Math.floor((done * 100) / total), needsReview: false };
}
export function formalizationNextAction(status: string, origin?: unknown) {
  // An already registered company: no deposit, the team checks the certificate then records the proof.
  if (origin === EXISTING_ORIGIN) return status === 'IN_REVIEW' ? 'OFFICIAL_PROOF_RECORDED' : null;
  // Entreprenant, mode A: the person files the free declaration; the team then checks the official receipt.
  if (origin === ENTREPRENANT_ORIGIN) return status === 'APPROVED' ? 'OFFICIAL_PROOF_RECORDED' : null;
  if (status === 'APPROVED') return 'DEPOSIT_REPORTED';
  if (status === 'DEPOSIT_REPORTED') return 'OFFICIAL_PROOF_RECORDED';
  return null;
}
export function evidenceError(status: string, action: string, input: Record<string, unknown>, hasDocument: boolean, origin?: unknown) {
  if (formalizationNextAction(status, origin) !== action) return 'Étape non autorisée. La revue puis le dépôt documenté sont obligatoires.';
  if (!hasDocument) return 'Choisis une pièce originale appartenant à cette entreprise, différente du PDF préparatoire.';
  if (action === 'DEPOSIT_REPORTED' && input['mandateConfirmed'] !== true) return 'Le mandat et l’habilitation du déposant doivent être vérifiés.';
  if (action === 'OFFICIAL_PROOF_RECORDED' && input['authenticityConfirmed'] !== true) return 'La vérification auprès de l’autorité émettrice est obligatoire.';
  return '';
}
/** PF05.03 : un papier ajouté ou remplacé (champ « …DocumentId ») demande une nouvelle confirmation avant l’envoi. */
export function pieceChanged(previous: Record<string, unknown>, incoming: Record<string, unknown>): boolean {
  return Object.keys(incoming).some(k => k.endsWith('DocumentId') && Boolean(incoming[k]) && incoming[k] !== previous[k]);
}
