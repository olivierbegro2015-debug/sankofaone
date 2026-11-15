// Sign-in and sign-up links open on the visitor's own country page (/pays/<cc>#acces), so every country page
// works on its own like the Côte d'Ivoire one: its flag, language, WhatsApp code and offers stay those of the country.
import { COUNTRIES } from './countries';

export type LoginMode = 'signin' | 'signup' | 'otp';
const LOGIN_MODES = ['signin', 'signup', 'otp', 'reset'];
const known = (code: string | null | undefined) => Boolean(code && COUNTRIES.some(c => c.code === code.toUpperCase()));

/** Link to the sign-in form of a country page; unknown or missing country falls back to Côte d'Ivoire. */
export function loginHref(country: string | null | undefined, mode?: LoginMode, extra: Record<string, string> = {}): string {
  const cc = (known(country) ? country! : 'CI').toLowerCase();
  const q = new URLSearchParams({ ...(mode ? { mode } : {}), ...extra }).toString();
  return `/pays/${cc}${q ? `?${q}` : ''}#acces`;
}

/** Older links to the sign-in form on « / » (e-mails, shared links, other pages): same request, on the page of the
 *  country the visitor chose. Côte d'Ivoire keeps « / ». Returns null when nothing must change. */
export function countryLoginRedirect(path: string, search: string, hash: string, stored: string | null | undefined): string | null {
  if (path !== '/' || !known(stored) || stored!.toUpperCase() === 'CI') return null;
  if (hash !== '#acces' && !LOGIN_MODES.includes(new URLSearchParams(search).get('mode') ?? '')) return null;
  return `/pays/${stored!.toLowerCase()}${search}${hash}`;
}
