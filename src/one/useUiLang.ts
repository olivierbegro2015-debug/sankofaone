import { useEffect, useState } from 'react';
import { DICTS, isUiLang, officialUiLang, type UiLang } from './i18n';
import { setAppLang, ensureTermPack, termPackReady } from './appI18n';
import { useVisitorPrefs, writeVisitorPrefs, type VisitorPrefs } from './visitorPrefs';

const LANG_KEY = 'sankofa-lang';
const LANG_COUNTRY_KEY = 'sankofa-lang-country';

const LANG_BY_COUNTRY_KEY = 'sankofa-lang-by-country';

const code = (country?: string) => (country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : undefined);
/** An arrival hint/old cookie is not a deliberate language choice for an Arabic-speaking country. */
export function initialUiLang(forced: UiLang | undefined, country: string | undefined, requested: UiLang | undefined, visitor: VisitorPrefs): UiLang {
  if (forced) return forced;
  const c = code(country);
  if (c && officialUiLang(c) === 'ar') return visitor.country === c && visitor.explicit && visitor.lang ? visitor.lang : 'ar';
  return requested ?? (c ? visitor.country === c && visitor.lang ? visitor.lang : officialUiLang(c) : visitor.lang ?? 'fr');
}

/**
 * Language to show.
 * - A page tied to a country (country page, public journeys, client space of a company) opens in that country's official language,
 *   unless the visitor chose another language for that country (a French- or Arabic-speaking client in an English- or Portuguese-speaking country).
 * - Pages without a country use the last choice, then French.
 */
export function resolveUiLang(country: string | undefined, stored: string | null, byCountry: Record<string, string> | null, lastShown?: string): UiLang {
  const c = code(country);
  if (c) { const chosen = byCountry?.[c]; return isUiLang(chosen) ? chosen : officialUiLang(c); }
  // No country on the page: the language of the last country page shown (the server knows it too), else the last choice.
  return isUiLang(lastShown) ? lastShown : isUiLang(stored) ? stored : 'fr';
}

function readByCountry(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(LANG_BY_COUNTRY_KEY) || '{}') as unknown;
    const map: Record<string, string> = raw && typeof raw === 'object' ? { ...(raw as Record<string, string>) } : {};
    return map;
  } catch { return {}; }
}

/**
 * `forced` takes precedence over any stored choice.
 * `country`: the country the page is about (official language unless a choice was made for that country).
 * The translation language is applied before any text of the caller is rendered.
 */
export function useUiLang(forced?: UiLang, country?: string, requested?: UiLang) {
  const visitor = useVisitorPrefs();
  const c0 = code(country);
  // First render = what the server sent: the visitor's language for that country (cookie), else its official language.
  const linkLang = c0 && officialUiLang(c0) === 'ar' ? undefined : requested;
  const [lang, setLangState] = useState<UiLang>(initialUiLang(forced, country, requested, visitor));
  useEffect(() => {
    if (forced) { if (termPackReady(forced)) setLangState(forced); else void ensureTermPack(forced).then(() => setLangState(forced)); return; }
    // A link chooses this display, not a permanent country preference. Only the visitor's selector persists it.
    if (linkLang) { if (termPackReady(linkLang)) setLangState(linkLang); else void ensureTermPack(linkLang).then(() => setLangState(linkLang)); return; }
    let s: string | null = null;
    try { s = localStorage.getItem(LANG_KEY); } catch { /* storage unavailable */ }
    const next = resolveUiLang(country, s, readByCountry(), visitor.lang);
    if (termPackReady(next)) setLangState(next); else void ensureTermPack(next).then(() => setLangState(next));
  }, [forced, country, requested]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remember the country page's language for the next server-rendered page.
  useEffect(() => { const c = code(country); if (c && !forced && !linkLang) { const choice = readByCountry()[c]; writeVisitorPrefs(c, lang, isUiLang(choice) && choice === lang); } }, [country, lang, forced, linkLang]);
  useEffect(() => {
    if (forced) return;
    const sync = (e: Event) => { const l = (e as CustomEvent<string>).detail; if (isUiLang(l)) { if (termPackReady(l)) setLangState(l); else void ensureTermPack(l).then(() => setLangState(l)); } };
    addEventListener('sankofa-lang-change', sync);
    return () => removeEventListener('sankofa-lang-change', sync);
  }, [forced]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  setAppLang(lang);
  const setLang = (l: UiLang) => {
    const c = code(country);
    if (!forced) try {
      localStorage.setItem(LANG_KEY, l);
      if (c) { const map = readByCountry(); map[c] = l; localStorage.setItem(LANG_BY_COUNTRY_KEY, JSON.stringify(map)); writeVisitorPrefs(c, l, true); }
      else if (visitor.country) writeVisitorPrefs(visitor.country, l);
      localStorage.removeItem(LANG_COUNTRY_KEY);
    } catch { /* storage unavailable */ }
    // The new language's translations are fetched first, so the page never shows half French, half translated.
    const apply = () => {
      setAppLang(l); setLangState(l);
      if (!forced) dispatchEvent(new CustomEvent('sankofa-lang-change', { detail: l }));
    };
    if (termPackReady(l)) apply(); else void ensureTermPack(l).then(apply);
  };
  return { lang, setLang, t: DICTS[lang] };
}

/**
 * Pages that render their texts outside the shell (inside <PublicShell>) call this so their own L() texts follow a language
 * change made in the shell's selector: the page re-renders with the new language, without losing what was typed.
 */
export function useLangRefresh(): void {
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => bump(n => n + 1);
    addEventListener('sankofa-lang-change', on);
    return () => removeEventListener('sankofa-lang-change', on);
  }, []);
}
