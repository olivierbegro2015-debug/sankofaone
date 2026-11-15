// Fingerprint / face sign-in (WebAuthn passkeys): browser-safe rules shared by the server functions,
// the sign-in button and the « Mon compte » card. The fingerprint or face never leaves the phone:
// Sankofa One only stores a public key, and every attempt uses a single-use challenge.

/** A challenge lives 5 minutes and can be used once. */
export const PASSKEY_CHALLENGE_TTL_MS = 5 * 60_000;
/** After a passkey sign-in, the new session must claim its second-step grant within 3 minutes. */
export const PASSKEY_GRANT_TTL_MS = 3 * 60_000;
/** At most 10 active passkeys per account (one per phone or computer). */
export const PASSKEY_MAX_PER_USER = 10;
/** Sign-in attempts allowed per network address over 15 minutes. */
export const PASSKEY_LOGIN_WINDOW_MS = 15 * 60_000;
export const PASSKEY_LOGIN_MAX_PER_IP = 30;
export const PASSKEY_REGISTER_MAX_PER_USER = 10;

export type RelyingParty = { rpID: string; origin: string };

/**
 * Which site the passkey belongs to, from the browser's Origin header. Passkeys made on
 * sankofaone.com work on www.sankofaone.com and sankofaone.com; other hosts (app preview,
 * localhost) keep their own passkeys. Any other origin is refused.
 */
export function relyingParty(origin: string | null | undefined): RelyingParty | null {
  if (!origin) return null;
  let u: URL;
  try { u = new URL(origin); } catch { return null; }
  if (u.username || u.password || u.pathname !== '/' && u.pathname !== '') return null;
  const host = u.hostname.toLowerCase();
  const local = host === 'localhost';
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null;
  if (host === 'sankofaone.com' || host.endsWith('.sankofaone.com')) return { rpID: 'sankofaone.com', origin: u.origin };
  if (local || host.endsWith('.lovable.app') || host.endsWith('.lovableproject.com')) return { rpID: host, origin: u.origin };
  return null;
}

/** True while this address may still ask for a sign-in challenge. */
export function passkeyLoginAllowed(recentFromIp: number): boolean {
  return recentFromIp < PASSKEY_LOGIN_MAX_PER_IP;
}

/** Short device name shown in « Mon compte » (never the full browser signature). */
export function deviceLabel(userAgent: string | null | undefined): string {
  const ua = userAgent ?? '';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Appareil';
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return (browser ? `${os} · ${browser}` : os).slice(0, 60);
}

/** Base64url check for WebAuthn identifiers sent by the browser. */
export const isB64url = (s: unknown, max = 1400): s is string => typeof s === 'string' && s.length >= 16 && s.length <= max && /^[A-Za-z0-9_-]+$/.test(s);
