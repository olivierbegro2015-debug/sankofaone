// Country admins (Olivier, 18 nov. 2026): only super admins (scope ALL) name or remove a country admin.
// A country admin sees and handles only its country (adminScope.ts). The super admin scope is never granted here.
import { COUNTRIES } from './countries';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export type GrantInput = { email: string; country: string };

/** Validates an untrusted request; returns the error message, or the normalised grant. */
export function parseGrant(input: unknown): { ok: true; grant: GrantInput } | { ok: false; error: string } {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const email = typeof o['email'] === 'string' ? o['email'].trim().toLowerCase() : '';
  const country = typeof o['country'] === 'string' ? o['country'].trim().toUpperCase() : '';
  if (!EMAIL.test(email)) return { ok: false, error: 'Adresse e-mail invalide.' };
  if (country === 'ALL') return { ok: false, error: 'L’accès super admin ne se donne pas ici.' };
  if (!COUNTRIES.some(c => c.code === country)) return { ok: false, error: 'Choisis un pays de la plateforme.' };
  return { ok: true, grant: { email, country } };
}

/** A country scope can be removed; ALL (super admin) never through this tool, and never from oneself. */
export function revokeError(scope: string, targetUserId: string | null, actorId: string): string | null {
  if (scope === 'ALL') return 'L’accès super admin ne se retire pas ici.';
  if (!/^[A-Z]{2}$/.test(scope)) return 'Pays invalide.';
  if (targetUserId && targetUserId === actorId) return 'Tu ne peux pas retirer ton propre accès.';
  return null;
}
