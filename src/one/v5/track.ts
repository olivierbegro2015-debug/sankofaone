// P10 « Suivre mon dossier »: four real steps derived from persisted formalization statuses.
// The company is shown as created ONLY with OFFICIAL_PROOF_RECORDED (official proof checked by staff).
export type TrackState = 'done' | 'now' | 'todo';
export const TRACK_STEPS = ['saved', 'review', 'filing', 'proof'] as const;
export type TrackStep = (typeof TRACK_STEPS)[number];

const ORDER: Record<string, number> = { DRAFT: 0, INCOMPLETE: 1, IN_REVIEW: 1, APPROVED: 2, PREPARED: 2, DEPOSIT_REPORTED: 3, OFFICIAL_PROOF_RECORDED: 4 };

/** Index of the step in progress (0–3), 4 when the official proof is recorded, -1 without a dossier. */
export function trackPosition(status: string | undefined): number {
  return status && status in ORDER ? ORDER[status]! : -1;
}

export function trackStates(status: string | undefined): Record<TrackStep, TrackState> {
  const pos = trackPosition(status);
  return Object.fromEntries(TRACK_STEPS.map((s, i) => [s, pos > i || (i === 0 && pos >= 0 && status !== 'DRAFT') || pos === 4 ? 'done' : pos === i ? 'now' : 'todo'])) as Record<TrackStep, TrackState>;
}

export const isCompanyCreated = (status: string | undefined) => status === 'OFFICIAL_PROOF_RECORDED';

/** Short human reference shown to the client and the operator: SNK-XXXXXX. */
export const dossierReference = (id: string) => `SNK-${id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;

export const TRACK_BADGE: Record<string, string> = {
  DRAFT: 'Brouillon', INCOMPLETE: 'Pièces à compléter', IN_REVIEW: 'En vérification', APPROVED: 'Validé en interne',
  PREPARED: 'Prêt pour dépôt', DEPOSIT_REPORTED: 'Dépôt signalé', OFFICIAL_PROOF_RECORDED: 'Preuve officielle enregistrée',
};
