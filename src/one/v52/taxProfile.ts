// V5.2 § 9 — progressive tax profile (Fiscalis). Browser-safe. The tax identifier and regime are issued by the national
// tax administration; Sankofa records them with proof. Until the team verifies them, every deadline is indicative.
import { fiscalId } from '../fiscalId';

export const TAX_PROFILE_VERSION = 'TAXPROFILE-2026-11-12';
export type TaxProfileStatus = 'NOT_SET' | 'IN_PROGRESS' | 'VALIDATED' | 'TO_REVIEW';
export const TAX_STATUS_LABEL: Record<TaxProfileStatus, string> = { NOT_SET: 'Non renseigné', IN_PROGRESS: 'En cours de vérification', VALIDATED: 'Vérifié', TO_REVIEW: 'À revoir' };
export type TaxProfile = { status: TaxProfileStatus; taxpayerId: string | null; regime: string | null; center: string | null; effectiveOn: string | null; evidenceDocumentId: string | null; reviewNote: string | null; reviewedAt: string | null; revision: number };
export const EMPTY_TAX_PROFILE: TaxProfile = { status: 'NOT_SET', taxpayerId: null, regime: null, center: null, effectiveOn: null, evidenceDocumentId: null, reviewNote: null, reviewedAt: null, revision: 0 };

/** Name of the proof document: the DFE in Côte d'Ivoire only; elsewhere the national tax registration certificate. */
export const taxEvidenceName = (country: string) => country === 'CI' ? 'Déclaration fiscale d’existence (DFE)' : `Attestation d’immatriculation fiscale (${fiscalId(country).short})`;

/** Deadlines are « obligations vérifiées » only with a verified profile; otherwise « indicatives » (V52-017, AT-10, AT-11). */
export const deadlinesConfidence = (status: TaxProfileStatus | undefined): 'VERIFIED' | 'INDICATIVE' => status === 'VALIDATED' ? 'VERIFIED' : 'INDICATIVE';

export function taxProfileError(input: Record<string, unknown>, today = new Date().toISOString().slice(0, 10)): string | null {
  const id = String(input['taxpayerId'] ?? '').trim();
  if (id.length < 3 || id.length > 60 || !/^[A-Za-z0-9 ./-]+$/.test(id)) return 'Indique ton identifiant fiscal tel qu’il figure sur ton attestation.';
  const regime = String(input['regime'] ?? '').trim();
  if (regime.length > 120) return 'Régime fiscal trop long.';
  const center = String(input['center'] ?? '').trim();
  if (center.length > 160) return 'Centre des impôts trop long.';
  const eff = String(input['effectiveOn'] ?? '');
  if (eff && (!/^\d{4}-\d{2}-\d{2}$/.test(eff) || eff > today)) return 'Date d’effet invalide ou future.';
  if (typeof input['evidenceDocumentId'] !== 'string' || !input['evidenceDocumentId']) return 'Choisis le justificatif fiscal déposé dans tes documents.';
  return null;
}

/** Staff review: validating needs a documented authenticity check; « À revoir » needs a reason for the client. */
export function taxReviewError(current: TaxProfileStatus, input: Record<string, unknown>): string | null {
  if (current !== 'IN_PROGRESS') return 'Seul un profil en cours de vérification peut être revu.';
  if (input['decision'] === 'VALIDATED') {
    if (input['authenticityConfirmed'] !== true) return 'Confirme avoir vérifié le justificatif auprès de l’administration fiscale.';
    if (String(input['source'] ?? '').trim().length < 5) return 'Indique la source du contrôle.';
    return null;
  }
  if (input['decision'] === 'TO_REVIEW') return String(input['note'] ?? '').trim().length >= 5 ? null : 'Explique au client ce qu’il faut corriger.';
  return 'Décision invalide.';
}
