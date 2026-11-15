// Lot C0 : un projet produit par Sankofa et rattaché à un dossier ne se signe qu'après sa relecture interne
// (deux personnes si personne n'est noté comme producteur), ou avec une exception notée par l'équipe.
// Règle partagée et déterministe ; l'interrupteur signature_requires_review décide si elle s'applique.
export const SIGNATURE_GATE_VERSION = 'SIGNATURE-RELECTURE-2026-11-16';
export const REVIEW_REQUIRED_MESSAGE = 'Ce projet doit d’abord être relu et validé par l’équipe Sankofa avant d’être signé. Tu seras prévenu dès qu’il est prêt.';

export type GateInput = { switchOn: boolean; sankofaDraft: boolean; approved: boolean; exception: boolean };
/** null = la signature peut avoir lieu ; sinon le message à afficher. */
export function signatureGateError(g: GateInput): string | null {
  if (!g.switchOn || !g.sankofaDraft) return null;
  if (g.approved || g.exception) return null;
  return REVIEW_REQUIRED_MESSAGE;
}

/** Motif d'une exception : une vraie phrase, sans dépasser 500 caractères. */
export function exceptionReasonError(reason: unknown): string | null {
  if (typeof reason !== 'string' || reason.trim().length < 10) return 'Explique en une phrase pourquoi ce projet peut être signé avant sa relecture (10 caractères au moins).';
  if (reason.trim().length > 500) return 'Le motif ne doit pas dépasser 500 caractères.';
  return null;
}
