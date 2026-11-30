// Last country page and language shown to this visitor, kept in a small functional cookie (no personal data)
// so the server sends pages directly in the right language instead of French first.
import { createIsomorphicFn } from '@tanstack/react-start';
import { useRouter } from '@tanstack/react-router';
import { COUNTRIES } from './countries';
import { isUiLang, type UiLang } from './i18n';

export const VISITOR_COOKIE = 'sankofa_ui';
export type VisitorPrefs = { country?: string; lang?: UiLang; explicit?: boolean };

/** « AO-pt » → { country: 'AO', lang: 'pt' }; anything else is ignored. */
export function parseVisitorCookie(raw: string | null | undefined): VisitorPrefs {
  const m = /^([A-Z]{2})-([a-z]{2})(-u)?$/.exec(raw ?? '');
  const country = m?.[1], lang = m?.[2];
  if (!country || !COUNTRIES.some(c => c.code === country) || !isUiLang(lang)) return {};
  return { country, lang, ...(m?.[3] ? { explicit: true } : {}) };
}

const fromDocument = () => { try { return document.cookie.split('; ').find(x => x.startsWith(`${VISITOR_COOKIE}=`))?.slice(VISITOR_COOKIE.length + 1); } catch { return undefined; } };

/** Same value during server rendering and in the browser, so the first paint and hydration agree. */
export const readVisitorPrefs = createIsomorphicFn()
  .server(async (): Promise<VisitorPrefs> => {
    const { getCookie } = await import('@tanstack/react-start/server');
    return parseVisitorCookie(getCookie(VISITOR_COOKIE));
  })
  .client(async (): Promise<VisitorPrefs> => parseVisitorCookie(fromDocument()));

export function writeVisitorPrefs(country: string, lang: UiLang, explicit = false) {
  const value = `${country.toUpperCase()}-${lang}${explicit ? '-u' : ''}`;
  if (!parseVisitorCookie(value).country) return;
  try {
    if (fromDocument() === value) return;
    document.cookie = `${VISITOR_COOKIE}=${value}; path=/; max-age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch { /* cookies unavailable */ }
}

/** Preferences read by the root route (empty outside the router, e.g. in tests). */
export function useVisitorPrefs(): VisitorPrefs {
  const router = useRouter({ warn: false });
  const ctx = router?.state.matches[0]?.context as { visitor?: VisitorPrefs } | undefined;
  return ctx?.visitor ?? {};
}
