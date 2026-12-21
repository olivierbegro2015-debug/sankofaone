import { seatProofLabel } from '../mandate';
// P06–P09 « Dossier express » rules, browser-safe and deterministic.
// They only describe what the client still has to do; the engine re-checks everything on submission.
import { BIRTH_EXTRACT_FIELD, evidenceLabels } from '../compliance';
import { formality } from '../countryFormalities';
import type { DocumentItem, RecordItem } from '../types';
import { trackPosition } from './track';
import { isStructure, structureView } from '../legalStructures';
import { ENTREPRENANT_FORM, authorizationRequired, isPhoneNumber, personalPhoneRequired, type Answers } from '../entrepreneurStatus';

export type PieceStatus = 'PROVIDED' | 'TO_PROVIDE' | 'TO_CONFIRM' | 'SANKOFA';
export type Piece = { key: string; label: string; detail?: string; status: PieceStatus; personal: boolean; uploadable: boolean };
export const PIECE_BADGE: Record<PieceStatus, string> = {
  PROVIDED: 'Reçue', TO_PROVIDE: 'À ajouter', TO_CONFIRM: 'À vérifier', SANKOFA: 'On s’en occupe',
};

/** « Je ne l’ai pas encore » : papiers que le client dit ne pas avoir pour l’instant (liste de clés séparées par des virgules). */
export const PIECES_LATER_FIELD = 'piecesLater';
const LATER_KEY = /^[a-z][A-Za-z]{2,40}DocumentId$/;
export function parsePiecesLater(v: unknown): string[] {
  if (typeof v !== 'string' || !v) return [];
  return [...new Set(v.split(',').map(k => k.trim()).filter(k => LATER_KEY.test(k)))];
}
export function piecesLaterError(v: unknown): string | null {
  if (v === undefined || v === '') return null;
  if (typeof v !== 'string' || v.length > 600) return 'Liste des papiers à apporter plus tard invalide.';
  const parts = v.split(',');
  return parts.length <= 12 && parts.every(k => LATER_KEY.test(k)) && new Set(parts).size === parts.length ? null : 'Liste des papiers à apporter plus tard invalide.';
}
export function togglePieceLater(v: unknown, key: string): string {
  const list = parsePiecesLater(v);
  return (list.includes(key) ? list.filter(k => k !== key) : [...list, key]).join(',');
}

export const PROJECT_FIELDS = ['companyName', 'activity', 'address'] as const;
const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

/** A piece counts as provided only when it links to an original of this business (not a generated draft). */
export function linkedDocument(data: Record<string, unknown>, key: string, documents: DocumentItem[]) {
  return documents.find(d => d.id === data[key] && d.category !== 'Formalisation');
}

/** Pieces shown on P08. Only the ID document is mandatory; Sankofa prepares the rest (CI). */
export function expressPieces(country: string, legalForm: string, data: Record<string, unknown>, documents: DocumentItem[]): Piece[] {
  const has = (key: string) => Boolean(linkedDocument(data, key, documents));
  if (legalForm === ENTREPRENANT_FORM) return entreprenantPieces(data, documents, country);
  const f = formality(country);
  const pieces: Piece[] = [{ key: 'identityDocumentId', label: 'Pièce d’identité', detail: f.id, status: has('identityDocumentId') ? 'PROVIDED' : 'TO_PROVIDE', personal: true, uploadable: true }];
  // SCI, GIE, succursale, bureau de représentation: sourced checklist per country; only the ID blocks the dossier.
  if (isStructure(legalForm)) {
    const v = structureView(legalForm, country);
    pieces.push({ key: 'constitutionDocumentId', label: legalForm === 'GIE' ? 'Contrat constitutif et actes' : legalForm === 'SCI' ? 'Statuts et autres actes' : 'Décision d’ouverture et actes', status: has('constitutionDocumentId') ? 'PROVIDED' : 'SANKOFA', personal: false, uploadable: true });
    pieces.push({ key: 'seatDocumentId', label: seatProofLabel(data), status: has('seatDocumentId') ? 'PROVIDED' : 'TO_CONFIRM', personal: false, uploadable: true });
    (v?.pieces ?? []).slice(1).forEach((label, i) => pieces.push({ key: `structure:${i}`, label, detail: v?.status === 'CONFIRMED' ? 'Liste publiée par le guichet' : 'À confirmer avec le guichet national', status: 'TO_CONFIRM', personal: false, uploadable: false }));
    return pieces;
  }
  if (country !== 'CI') {
    // Verified national formalities: Sankofa prepares the constitutive acts; the desk may ask for national extras.
    if (legalForm !== 'EI') pieces.push({ key: 'constitutionDocumentId', label: 'Statuts et autres actes', detail: f.acts, status: has('constitutionDocumentId') ? 'PROVIDED' : 'SANKOFA', personal: false, uploadable: true });
    pieces.push({ key: 'seatDocumentId', label: seatProofLabel(data), status: has('seatDocumentId') ? 'PROVIDED' : 'TO_CONFIRM', personal: false, uploadable: true });
    return pieces;
  }
  const domiciled = Number(data['domiciliationMonths'] ?? 0) > 0;
  pieces.push({ key: 'seatDocumentId', label: seatProofLabel(data), status: has('seatDocumentId') ? 'PROVIDED' : domiciled ? 'SANKOFA' : 'TO_CONFIRM', personal: false, uploadable: true });
  if (legalForm !== 'EI') pieces.push({ key: 'constitutionDocumentId', label: 'Statuts et autres actes', status: has('constitutionDocumentId') ? 'PROVIDED' : 'SANKOFA', personal: false, uploadable: true });
  for (const key of ['criminalRecordDocumentId', 'residenceDocumentId']) pieces.push({ key, label: evidenceLabels[key] ?? key, status: has(key) ? 'PROVIDED' : 'SANKOFA', personal: true, uploadable: true });
  // Optional: when absent, the team requests it from the ONECI (back-office link).
  pieces.push({ key: BIRTH_EXTRACT_FIELD, label: 'Extrait de naissance', status: has(BIRTH_EXTRACT_FIELD) ? 'PROVIDED' : 'SANKOFA', personal: true, uploadable: true });
  // Local loué : pièce du bailleur (non obligatoire, impossible à préparer à sa place).
  if (data['hasLandlord'] === 'oui') pieces.push({ key: 'lessorIdDocumentId', label: 'Pièce d’identité du bailleur', status: has('lessorIdDocumentId') ? 'PROVIDED' : 'TO_CONFIRM', personal: false, uploadable: true });
  pieces.push({ key: 'utilityBillDocumentId', label: 'Facture CIE ou SODECI du local', status: has('utilityBillDocumentId') ? 'PROVIDED' : 'TO_CONFIRM', personal: false, uploadable: false });
  pieces.push({ key: 'seatPlanDocumentId', label: 'Plan de localisation', status: documents.some(d => d.id === data['seatPlanDocumentId']) ? 'PROVIDED' : 'SANKOFA', personal: false, uploadable: false });
  return pieces;
}

const qualificationAnswers = (data: Record<string, unknown>) => (data['qualification'] as { answers?: Answers } | undefined)?.answers;

/** AUDCG art. 62–63 pieces for the entreprenant declaration. Only the ID (and a required authorization) block submission;
 * the others are listed as « À joindre au dépôt » because the person files them with the competent authority. */
export function entreprenantPieces(data: Record<string, unknown>, documents: DocumentItem[], country = 'CI'): Piece[] {
  const has = (key: string) => Boolean(linkedDocument(data, key, documents));
  const st = (key: string, missing: PieceStatus): PieceStatus => has(key) ? 'PROVIDED' : missing;
  const ci = country === 'CI';
  const pieces: Piece[] = [
    { key: 'identityDocumentId', label: 'Pièce d’identité', detail: ci ? 'CNI, passeport ou pièce en tenant lieu, à jour (décret n° 2017-409, art. 2 ; AUDCG art. 63)' : 'CNI, passeport ou document administratif d’identité (AUDCG art. 63)', status: st('identityDocumentId', 'TO_PROVIDE'), personal: true, uploadable: true },
    { key: 'residenceDocumentId', label: 'Certificat de résidence', detail: 'À joindre au dépôt (AUDCG art. 63) — à confirmer auprès de l’autorité', status: st('residenceDocumentId', 'TO_CONFIRM'), personal: true, uploadable: true },
  ];
  if (data['maritalStatus'] === 'MARRIED') pieces.push({ key: 'marriageDocumentId', label: 'Extrait d’acte de mariage', detail: 'Le cas échéant (AUDCG art. 63)', status: st('marriageDocumentId', 'TO_CONFIRM'), personal: true, uploadable: true });
  const answers = qualificationAnswers(data);
  if (answers && answers.regulated !== 'NO') pieces.push({ key: 'authorizationDocumentId', label: 'Autorisation préalable d’exercer', detail: authorizationRequired(answers) ? 'Obligatoire pour ton activité' : 'À vérifier par un juriste', status: st('authorizationDocumentId', authorizationRequired(answers) ? 'TO_PROVIDE' : 'TO_CONFIRM'), personal: false, uploadable: true });
  pieces.push({ key: 'criminalRecordDocumentId', label: 'Extrait de casier judiciaire', detail: 'Dans les 75 jours après la déclaration (AUDCG art. 63) — à confirmer auprès de l’autorité', status: st('criminalRecordDocumentId', 'TO_CONFIRM'), personal: true, uploadable: true });
  return pieces;
}

/** Contact is optional, but when given it must look like a phone number or an e-mail. */
export function contactError(value: unknown): string {
  if (value === undefined || value === '') return '';
  const v = String(value).trim();
  if (v.length > 120) return 'Trop long.';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return '';
  if (/^\+?[0-9 ().-]{8,20}$/.test(v) && v.replace(/\D/g, '').length >= 8) return '';
  return 'Écris un bon numéro de téléphone ou un bon e-mail.';
}

/** Step to resume (0 projet, 1 informations, 2 documents, 3 validation, 4 envoyé). */
export function expressResumeStep(record: RecordItem | undefined, documents: DocumentItem[]): number {
  if (!record) return 0;
  if (record.status !== 'DRAFT') return 4;
  const d = record.data;
  if (!PROJECT_FIELDS.every(k => filled(d[k]))) return 0;
  if (!filled(d['manager'])) return 1;
  if (!linkedDocument(d, 'identityDocumentId', documents)) return 2;
  return 3;
}

/** What still blocks « Soumettre pour contrôle », mirroring the engine's dossier checks. */
export function submitBlockers(record: RecordItem | undefined, businessLegalForm: string, documents: DocumentItem[]): string[] {
  if (!record) return ['Commence par ton projet.'];
  const d = record.data, out: string[] = [];
  if (!PROJECT_FIELDS.every(k => filled(d[k]))) out.push('Ajoute le nom, ce que tu fais et l’adresse.');
  if (!filled(d['manager'])) out.push('Ajoute le nom du dirigeant.');
  if (d['legalForm'] !== businessLegalForm) out.push('Le type d’entreprise ne correspond pas.');
  if (!linkedDocument(d, 'identityDocumentId', documents)) out.push('Ajoute ta CNI ou ton passeport.');
  if (businessLegalForm === ENTREPRENANT_FORM && authorizationRequired(qualificationAnswers(d)) && !linkedDocument(d, 'authorizationDocumentId', documents)) out.push('Ajoute ton autorisation d’exercer.');
  if (businessLegalForm === ENTREPRENANT_FORM && personalPhoneRequired(String(qualificationAnswers(d)?.country ?? '')) && !isPhoneNumber(d['contact'])) out.push('Écris ton numéro de téléphone personnel, à ton nom.');
  return out;
}

/** Four-step journey, same counting as « Mon suivi » (track.ts): 0 saved, 1 review, 2 filing, 3 proof; 4 once the official proof is recorded. */
export function journeyStep(record: RecordItem | undefined, _documents: DocumentItem[] = []): number {
  return Math.max(0, trackPosition(record?.status));
}

/** Étape avec des changements tapés mais pas encore enregistrés (comparés aux valeurs du dossier). */
export function expressStepDirty(step: number, data: Record<string, unknown>, typed: { project: Record<string, string>; info: Record<string, string>; options: Record<string, string> }, fallback: { companyName: string; activity: string; contact: string; maritalStatus?: string }): boolean {
  const saved = (k: string, alt = '') => String(data[k] ?? alt).trim();
  const differs = (values: Record<string, string>, alts: Record<string, string>) => Object.entries(values).some(([k, v]) => v.trim() !== saved(k, alts[k] ?? ''));
  if (step === 0) return differs(typed.project, { companyName: fallback.companyName, activity: fallback.activity });
  if (step === 1) return differs(typed.info, { contact: fallback.contact });
  if (step === 2) return Object.keys(typed.options).length > 0;
  return false;
}
