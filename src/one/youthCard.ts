/**
 * Carte Jeunes CIV (browser-safe, deterministic). The card is an eligibility check, never a payment instrument.
 * Owner decision of 19 Dec. 2026: the holder types the card number and sends a photo of the card; when the automatic
 * reading recognises a Carte Jeunes and reads the same number, the advantage opens at once and the team re-checks it
 * afterwards. When the reading service is unavailable the request waits for an operator. A typed number alone never opens it.
 * Discounts are computed by the server price function (prepare_sankofa_payment) and only while the switch is on.
 */
export const YOUTH_CARD_VERSION = 'CARTE-JEUNES-CI-2026-12-19';
export const YOUTH_CARD_PROFESSION = 'carte_jeunes';
export const YOUTH_CARD_COUNTRY = 'CI';
export const YOUTH_CARD_PORTAL = 'https://cartejeune.ci/';

export type YouthStatus = 'not_linked' | 'pending' | 'verified' | 'rejected' | 'expired' | 'suspended' | 'revoked';
export const YOUTH_STATUS_LABEL: Record<YouthStatus, string> = {
  not_linked: 'Pas encore rattachée', pending: 'Vérification demandée', verified: 'Carte vérifiée',
  rejected: 'Vérification refusée', expired: 'Validité expirée', suspended: 'Avantage suspendu', revoked: 'Éligibilité retirée',
};

/** Offer of 19 Dec. 2026 (owner): 50 % on every payable Sankofa service, at each payment, while the card is verified and valid. Applied only while the youth_card_discounts switch is on. */
export const YOUTH_OFFER = { pct: 50 } as const;
/** Products priced by prepare_sankofa_payment: all of them are discounted. Official fees are never part of these amounts. */
export const YOUTH_PRODUCTS = ['FORMALISATION', 'TPE', 'PME', 'TPE_AN', 'PME_AN', 'MODIFICATION'] as const;

/** Same rule as the server function, for display and tests: the amount taken off (the payer pays base − discount). */
export function youthDiscount(base: number, product: string): number {
  if (!Number.isFinite(base) || base <= 0 || !(YOUTH_PRODUCTS as readonly string[]).includes(product)) return 0;
  return base - Math.floor(base * (100 - YOUTH_OFFER.pct) / 100);
}

/** What the automatic reading says about the photo. The number read is compared, then discarded: it is never stored. */
export type YouthCardReading = { readable: boolean; isYouthCard: boolean; cardNumber: string; validUntil: string };
export function normalizeYouthReading(raw: Record<string, unknown>): YouthCardReading {
  const until = typeof raw['validUntil'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw['validUntil']) ? raw['validUntil'] : '';
  return { readable: raw['readable'] === true, isYouthCard: raw['isYouthCard'] === true, cardNumber: normalizeCardNumber(typeof raw['cardNumber'] === 'string' ? raw['cardNumber'] : '').slice(0, 30), validUntil: until };
}
export type YouthOcrOutcome = { ok: true; validUntil: string | null } | { ok: false; message: string };
/** Deterministic decision on a reading: a Carte Jeunes, readable, same number as typed, not expired. */
export function youthOcrOutcome(reading: YouthCardReading, typedNumber: string, today: string): YouthOcrOutcome {
  if (!reading.readable) return { ok: false, message: 'La photo de ta carte est illisible. Reprends-la bien à plat, sans reflet, avec les quatre coins visibles.' };
  if (!reading.isYouthCard) return { ok: false, message: 'Cette photo ne montre pas une Carte Jeunes. Prends en photo ta Carte Jeunes CIV.' };
  if (!reading.cardNumber || reading.cardNumber !== normalizeCardNumber(typedNumber)) return { ok: false, message: 'Le numéro écrit ne correspond pas à celui lu sur la photo. Vérifie le numéro ou reprends la photo.' };
  if (reading.validUntil && reading.validUntil < today) return { ok: false, message: 'Ta Carte Jeunes est expirée d’après la photo.' };
  return { ok: true, validUntil: reading.validUntil || null };
}
export const YOUTH_IMAGE_MIMES = ['image/jpeg', 'image/png'] as const;
export const YOUTH_IMAGE_MAX_BYTES = 3 * 1024 * 1024;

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
