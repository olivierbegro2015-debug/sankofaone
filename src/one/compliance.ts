import { countryName, countryPack } from './countries';
import type { Business, DocumentItem, RecordItem } from './types';

export const EVIDENCE_FIELDS = ['identityDocumentId', 'seatDocumentId', 'constitutionDocumentId'] as const;
export const WORKFLOW_FIELDS = ['reviewNote', 'reviewedBy', 'reviewedAt', 'nationalSource', 'nationalValidation', 'depositReference', 'depositDate', 'depositAuthority', 'depositDocumentId', 'depositRecordedBy', 'depositRecordedAt', 'officialReference', 'officialDocumentId', 'officialSource', 'officialDate', 'officialRecordedBy', 'officialRecordedAt', 'officialChecksum', 'officialVerificationNote'];
export const FORMALIZATION_STAGES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'] as const;
export const formalizationStageLabels: Record<string, string> = {
  DRAFT: 'Demande préparée', IN_REVIEW: 'Revue humaine', APPROVED: 'Revue interne validée',
  DEPOSIT_REPORTED: 'Dépôt renseigné par l’équipe', OFFICIAL_PROOF_RECORDED: 'Preuve externe contrôlée humainement',
};
export function dossierChecks(business: Business, record: RecordItem, documents: DocumentItem[]) {
  const fields = record.data;
  const linked = (key: string) => documents.some(document => document.id === fields[key] && document.category !== 'Formalisation');
  return [
    { key: 'country', label: `Pays : ${countryName(business.country)}`, ok: Boolean(countryPack(business.country)) },
    { key: 'identity', label: 'Dénomination, activité, siège et dirigeant déclarés', ok: ['companyName', 'activity', 'address', 'manager'].every(key => typeof fields[key] === 'string' && String(fields[key]).trim().length > 0) },
    { key: 'form', label: 'Forme juridique cohérente avec l’entreprise', ok: fields['legalForm'] === business.legalForm },
    { key: 'identityDocumentId', label: 'Pièce d’identité liée au dossier', ok: linked('identityDocumentId') },
    { key: 'seatDocumentId', label: 'Justificatif du siège lié au dossier', ok: linked('seatDocumentId') },
    ...(fields['legalForm'] === 'EI' ? [] : [{ key: 'constitutionDocumentId', label: 'Projet de statuts / acte constitutif lié au dossier', ok: linked('constitutionDocumentId') }]),
  ];
}
export function formalizationNextAction(status: string) {
  if (status === 'APPROVED') return 'DEPOSIT_REPORTED';
  if (status === 'DEPOSIT_REPORTED') return 'OFFICIAL_PROOF_RECORDED';
  return null;
}
export function evidenceError(status: string, action: string, input: Record<string, unknown>, hasDocument: boolean) {
  if (formalizationNextAction(status) !== action) return 'Étape non autorisée. La revue puis le dépôt documenté sont obligatoires.';
  if (!hasDocument) return 'Choisissez une pièce originale appartenant à cette entreprise, différente du PDF préparatoire.';
  if (action === 'DEPOSIT_REPORTED' && input['mandateConfirmed'] !== true) return 'Le mandat et l’habilitation du déposant doivent être contrôlés humainement.';
  if (action === 'OFFICIAL_PROOF_RECORDED' && input['authenticityConfirmed'] !== true) return 'Le contrôle humain auprès de l’autorité émettrice est obligatoire.';
  return '';
}