import { useEffect, useState } from 'react';
import { DICTS, isUiLang, officialUiLang, type UiLang } from './i18n';
import { setAppLang } from './appI18n';
import { useVisitorPrefs, writeVisitorPrefs } from './visitorPrefs';

const LANG_KEY = 'sankofa-lang';
const LANG_COUNTRY_KEY = 'sankofa-lang-country';

const LANG_BY_COUNTRY_KEY = 'sankofa-lang-by-country';

const code = (country?: string) => (country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : undefined);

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
  const [lang, setLangState] = useState<UiLang>(forced ?? requested ?? (c0 ? (visitor.country === c0 && visitor.lang ? visitor.lang : officialUiLang(c0)) : visitor.lang ?? 'fr'));
  useEffect(() => {
    if (forced) { setLangState(forced); return; }
    if (requested) { setLang(requested); return; }
    let s: string | null = null;
    try { s = localStorage.getItem(LANG_KEY); } catch { /* storage unavailable */ }
    setLangState(resolveUiLang(country, s, readByCountry(), visitor.lang));
  }, [forced, country, requested]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remember the country page's language for the next server-rendered page.
  useEffect(() => { const c = code(country); if (c && !forced) writeVisitorPrefs(c, lang); }, [country, lang, forced]);
  useEffect(() => {
    if (forced) return;
    const sync = (e: Event) => { const l = (e as CustomEvent<string>).detail; if (isUiLang(l)) setLangState(l); };
    addEventListener('sankofa-lang-change', sync);
    return () => removeEventListener('sankofa-lang-change', sync);
  }, [forced]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  setAppLang(lang);
  const setLang = (l: UiLang) => {
    const c = code(country);
    if (!forced) try {
      localStorage.setItem(LANG_KEY, l);
      if (c) { const map = readByCountry(); map[c] = l; localStorage.setItem(LANG_BY_COUNTRY_KEY, JSON.stringify(map)); }
      else if (visitor.country) writeVisitorPrefs(visitor.country, l);
      localStorage.removeItem(LANG_COUNTRY_KEY);
    } catch { /* storage unavailable */ }
    setAppLang(l); setLangState(l);
    if (!forced) dispatchEvent(new CustomEvent('sankofa-lang-change', { detail: l }));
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
