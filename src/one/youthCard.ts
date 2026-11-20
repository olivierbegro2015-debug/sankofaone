/**
 * Carte Jeunes CIV (browser-safe, deterministic). The card is an eligibility check, never a payment instrument.
 * Only an approved « Opérateur Carte Jeunes » partner (Côte d'Ivoire) or a Legalis Africa admin for CI records the
 * outcome of a check done in Business Pro; a number typed by the client is never a validation on its own.
 * Discounts are computed by the server price function (prepare_sankofa_payment) and only while the switch is on.
 */
export const YOUTH_CARD_VERSION = 'CARTE-JEUNES-CI-2026-11-20';
export const YOUTH_CARD_PROFESSION = 'carte_jeunes';
export const YOUTH_CARD_COUNTRY = 'CI';
export const YOUTH_CARD_PORTAL = 'https://cartejeune.ci/';

export type YouthStatus = 'not_linked' | 'pending' | 'verified' | 'rejected' | 'expired' | 'suspended' | 'revoked';
export const YOUTH_STATUS_LABEL: Record<YouthStatus, string> = {
  not_linked: 'Pas encore rattachée', pending: 'Vérification demandée', verified: 'Carte vérifiée',
  rejected: 'Vérification refusée', expired: 'Validité expirée', suspended: 'Avantage suspendu', revoked: 'Éligibilité retirée',
};

/** Proposed offer (cahier des charges): applied only while the youth_card_discounts switch is on. */
export const YOUTH_OFFER = { formalisationPct: 25, subscriptionPct: 20, subscriptionMonths: 3 } as const;

/** Same rule as the server function, for display and tests. Never negative, fees outside Sankofa fees are not discounted. */
export function youthDiscount(base: number, product: string, used: { formalisationPaid: boolean; subscriptionMonthsPaid: number }): number {
  if (!Number.isFinite(base) || base <= 0) return 0;
  if (product === 'FORMALISATION') return used.formalisationPaid ? 0 : Math.floor(base * YOUTH_OFFER.formalisationPct / 100);
  if (product === 'TPE' || product === 'PME') return used.subscriptionMonthsPaid >= YOUTH_OFFER.subscriptionMonths ? 0 : Math.floor(base * YOUTH_OFFER.subscriptionPct / 100);
  return 0;
}

/** Card number as written on the card: letters and digits only, upper case. */
export const normalizeCardNumber = (raw: string) => String(raw ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export function cardNumberError(raw: string): string | null {
  const n = normalizeCardNumber(raw);
  if (n.length < 6 || n.length > 24) return 'Indique le numéro inscrit sur ta Carte Jeune (6 à 24 caractères).';
  return null;
}
export const cardLast4 = (raw: string) => normalizeCardNumber(raw).slice(-4);

/** Who may change a status, and to what. Clients only ask (pending); operators and admins decide. */
const NEXT: Record<string, YouthStatus[]> = {
  pending: ['verified', 'rejected'],
  verified: ['suspended', 'revoked', 'expired'],
  suspended: ['verified', 'revoked'],
  rejected: [], expired: [], revoked: [],
};
export const canMove = (from: string, to: string) => (NEXT[from] ?? []).includes(to as YouthStatus);
/** A refused, expired or withdrawn card can ask for a new check (limited attempts). */
export const MAX_YOUTH_ATTEMPTS = 5;
export const canAskAgain = (status: string, attempts: number) => ['rejected', 'expired', 'revoked'].includes(status) && attempts < MAX_YOUTH_ATTEMPTS;

export type YouthDecision = { to: string; verificationRef?: string; validUntil?: string; note?: string; checkedInBusinessPro?: boolean };
/** Returns an error, or null. A positive check needs the Business Pro confirmation and an internal reference. */
export function decisionError(from: string, d: YouthDecision, today: string): string | null {
  if (!canMove(from, d.to)) return 'Ce changement de statut n’est pas possible.';
  if (d.to === 'verified') {
    if (!d.checkedInBusinessPro) return 'Confirme que tu as contrôlé la carte dans Business Pro.';
    if (!d.verificationRef || d.verificationRef.trim().length < 3) return 'Indique la référence de ton contrôle.';
    if (d.validUntil && (!/^\d{4}-\d{2}-\d{2}$/.test(d.validUntil) || d.validUntil < today)) return 'La date de fin de validité doit être aujourd’hui ou plus tard.';
  }
  if ((d.to === 'rejected' || d.to === 'revoked' || d.to === 'suspended') && (!d.note || d.note.trim().length < 3)) return 'Indique la raison au bénéficiaire.';
  return null;
}

/** A verified card whose end date has passed counts as expired. */
export const effectiveStatus = (status: string, validUntil: string | null | undefined, today: string): YouthStatus =>
  status === 'verified' && validUntil && validUntil < today ? 'expired' : (status as YouthStatus);
