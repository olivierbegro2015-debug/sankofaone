// V5.2 § 8 — SANKOFA Connect: e-GUFE (future CEPICI one-stop shop) adapter modes and the status model separating
// Sankofa's internal statuses from statuses issued by an authority. Browser-safe. The mode defaults to OFF and only a
// server environment value set after a signed agreement can change it; nothing here calls e-GUFE.
export const EGUFE_VERSION = 'EGUFE-2026-11-12';
export type EgufeMode = 'OFF' | 'MANUAL_VERIFIED' | 'SANDBOX' | 'LIVE_AUTHORIZED';
export const EGUFE_MODE_LABEL: Record<EgufeMode, string> = {
  OFF: 'Désactivé : exports et liens officiels seulement', MANUAL_VERIFIED: 'Preuves officielles contrôlées par l’équipe',
  SANDBOX: 'Environnement de test, isolé des dossiers réels', LIVE_AUTHORIZED: 'Connexion autorisée par convention',
};
export const parseEgufeMode = (v: unknown): EgufeMode => (['MANUAL_VERIFIED', 'SANDBOX', 'LIVE_AUTHORIZED'] as const).find(m => m === v) ?? 'OFF';
/** A real submission is possible only in LIVE_AUTHORIZED with every credential present (AT-14). */
export const egufeCanSubmit = (mode: EgufeMode, credentials: boolean) => mode === 'LIVE_AUTHORIZED' && credentials;

export type ProcedureStatus = 'DRAFT' | 'PRECHECK_READY' | 'EXPORTED' | 'SUBMISSION_REQUESTED' | 'SUBMITTED_EXTERNAL' | 'ACKNOWLEDGED_EXTERNAL' | 'NEEDS_CORRECTION' | 'APPROVED_EXTERNAL' | 'OFFICIAL_ACT_ISSUED';
/** § 8.3: which statuses can carry an official value (only with a verified external reference). */
export const PROCEDURE_STATUS: Record<ProcedureStatus, { label: string; official: boolean }> = {
  DRAFT: { label: 'Dossier en préparation', official: false },
  PRECHECK_READY: { label: 'Prêt selon le contrôle Sankofa', official: false },
  EXPORTED: { label: 'Dossier téléchargé', official: false },
  SUBMISSION_REQUESTED: { label: 'Transmission demandée à Sankofa', official: false },
  SUBMITTED_EXTERNAL: { label: 'Déposé auprès de l’autorité', official: true },
  ACKNOWLEDGED_EXTERNAL: { label: 'Accusé de réception de l’autorité', official: true },
  NEEDS_CORRECTION: { label: 'Complément demandé', official: false },
  APPROVED_EXTERNAL: { label: 'Décision favorable de l’autorité', official: true },
  OFFICIAL_ACT_ISSUED: { label: 'Acte officiel délivré et vérifié', official: true },
};

/** Maps a stored formalization to the two lines of E08: the Sankofa status, and the authority status only with proof. */
export function procedureStatus(status: string, data: Record<string, unknown>, precheckReady: boolean): { sankofa: ProcedureStatus; authority: ProcedureStatus | null } {
  const hasDeposit = typeof data['depositReference'] === 'string' && data['depositReference'] !== '';
  const hasProof = typeof data['officialReference'] === 'string' && typeof data['officialChecksum'] === 'string';
  if (status === 'OFFICIAL_PROOF_RECORDED' && hasProof) return { sankofa: 'SUBMISSION_REQUESTED', authority: 'OFFICIAL_ACT_ISSUED' };
  if (status === 'DEPOSIT_REPORTED' && hasDeposit) return { sankofa: 'SUBMISSION_REQUESTED', authority: 'SUBMITTED_EXTERNAL' };
  if (status === 'IN_REVIEW' || status === 'APPROVED') return { sankofa: 'SUBMISSION_REQUESTED', authority: null };
  if (data['reviewNote']) return { sankofa: 'NEEDS_CORRECTION', authority: null };
  if (data['exportedAt']) return { sankofa: 'EXPORTED', authority: null };
  return { sankofa: precheckReady ? 'PRECHECK_READY' : 'DRAFT', authority: null };
}
