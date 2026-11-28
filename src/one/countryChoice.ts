// Country the home page opens: an explicit choice made in the country menu wins over the detected country
// (edge network, no GPS, no personal data); Côte d'Ivoire when nothing is known. Browser-safe, no React.
export const COUNTRY_CHOICE_KEY = 'sankofa.countryChoice';

const valid = (code: string | null | undefined): string | null => {
  const c = (code ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
};

/** Pure rule: chosen > detected > last visited > CI. `allowed` limits every source to Sankofa One countries. */
export function arrivalCountry(src: { chosen?: string | null; detected?: string | null; last?: string | null }, allowed: (code: string) => boolean): string {
  for (const v of [src.chosen, src.detected, src.last]) { const c = valid(v); if (c && allowed(c)) return c; }
  return 'CI';
}

/** Remembers the visitor's explicit country choice on this device (kept across visits). */
export function rememberCountryChoice(code: string): void {
  const c = valid(code); if (!c) return;
  try { localStorage.setItem(COUNTRY_CHOICE_KEY, c); } catch { /* storage unavailable */ }
  try { sessionStorage.setItem('sankofa.country', c); } catch { /* storage unavailable */ }
  // Non-sensitive copy for the server redirect of "/" so the choice wins over the detected country.
  try { document.cookie = `sk_country=${c}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`; } catch { /* no document */ }
}

export function chosenCountry(): string | null {
  try { return valid(localStorage.getItem(COUNTRY_CHOICE_KEY)); } catch { return null; }
}

/** Page of the country this tab last showed (« / » otherwise), so « Accueil » never jumps to another country. */
export function lastCountryHome(): string {
  let c: string | null = null;
  try { c = valid(sessionStorage.getItem('sankofa.country')); } catch { /* storage unavailable */ }
  return c ? `/pays/${c.toLowerCase()}` : '/';
}
