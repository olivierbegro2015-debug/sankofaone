// Signature en série : règles d'ordre partagées (navigateur, moteur, page publique).
export interface SignerState { position: number; status: 'WAITING' | 'SIGNED' }
export const MAX_SIGNERS = 10;
/** A national statute must never be presented as applicable to another country's document. */
export const signatureJurisdiction = (country: string): 'CI' | 'NATIONAL_UNVERIFIED' => country === 'CI' ? 'CI' : 'NATIONAL_UNVERIFIED';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function nextSigner<T extends SignerState>(signers: T[]): T | null {
  return [...signers].sort((a, b) => a.position - b.position).find(s => s.status === 'WAITING') ?? null;
}
/** Un signataire ne peut signer que lorsque tous ceux qui le précèdent ont signé. */
export function isTurn(signers: SignerState[], position: number): boolean {
  return nextSigner(signers)?.position === position;
}
export function signersError(list: { name?: unknown; email?: unknown }[]): string | null {
  if (!Array.isArray(list) || list.length < 1) return 'Ajoute au moins un signataire.';
  if (list.length > MAX_SIGNERS) return `${MAX_SIGNERS} signataires au maximum.`;
  const emails = new Set<string>();
  for (const s of list) {
    const name = String(s.name ?? '').trim(), email = String(s.email ?? '').trim().toLowerCase();
    if (name.length < 2 || name.length > 120) return 'Chaque signataire doit avoir un nom.';
    if (!EMAIL.test(email) || email.length > 200) return `Adresse e-mail invalide : ${email || '(vide)'}.`;
    if (emails.has(email)) return 'Chaque signataire doit avoir une adresse e-mail différente.';
    emails.add(email);
  }
  return null;
}

// ---- Lot C0 : durée de vie des liens personnels ----
/** Un lien personnel de signature marche 30 jours ; le dirigeant peut le retirer ou en créer un nouveau. */
export const SIGNING_LINK_DAYS = 30;
export const linkExpiry = (now = Date.now()) => new Date(now + SIGNING_LINK_DAYS * 864e5).toISOString();
export type LinkState = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'SIGNED';
/** État d'un lien : signé, retiré, expiré, sinon actif. Un ancien lien sans date garde son fonctionnement. */
export function linkState(s: { status: string; expiresAt?: string | null; revokedAt?: string | null }, now = Date.now()): LinkState {
  if (s.status === 'SIGNED') return 'SIGNED';
  if (s.revokedAt) return 'REVOKED';
  if (s.expiresAt && Date.parse(s.expiresAt) <= now) return 'EXPIRED';
  return 'ACTIVE';
}
/** Réservation d'une signature en cours d'enregistrement : au-delà, une tentative interrompue peut reprendre. */
export const SIGN_CLAIM_MS = 2 * 60_000;
