import { useEffect, useState } from 'react';
import { DICTS, isUiLang, officialUiLang, type UiLang } from './i18n';
import { setAppLang } from './appI18n';

const LANG_KEY = 'sankofa-lang';
const LANG_COUNTRY_KEY = 'sankofa-lang-country';

const LANG_BY_COUNTRY_KEY = 'sankofa-lang-by-country';

const code = (country?: string) => (country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : undefined);

/**
 * Language to show.
 * - A choice made for a country is always kept for that country (a French- or Arabic-speaking client in an English- or Portuguese-speaking country).
 * - Country pages (`strict`) otherwise open in the country's official language, so every country page is shown in its own language by default.
 * - Elsewhere (client space, general pages) the last choice applies, then the country's official language, then French.
 */
export function resolveUiLang(country: string | undefined, stored: string | null, byCountry: Record<string, string> | null, strict = false): UiLang {
  const c = code(country);
  const chosen = c ? byCountry?.[c] : undefined;
  if (isUiLang(chosen)) return chosen;
  if (c && strict) return officialUiLang(c);
  if (isUiLang(stored)) return stored;
  return c ? officialUiLang(c) : 'fr';
}

function readByCountry(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(LANG_BY_COUNTRY_KEY) || '{}') as unknown;
    const map: Record<string, string> = raw && typeof raw === 'object' ? { ...(raw as Record<string, string>) } : {};
    // Former single-country storage: keep that choice for its country.
    const old = localStorage.getItem(LANG_COUNTRY_KEY), l = localStorage.getItem(LANG_KEY);
    if (old && code(old) && isUiLang(l) && !map[old.toUpperCase()]) map[old.toUpperCase()] = l;
    return map;
  } catch { return {}; }
}

/**
 * `forced` takes precedence over any stored choice.
 * `country`: the country the page is about; `strict` marks public country pages (official language unless a choice was made for that country).
 * The translation language is applied before any text of the caller is rendered.
 */
export function useUiLang(forced?: UiLang, country?: string, strict = false) {
  const [lang, setLangState] = useState<UiLang>(forced ?? (country ? officialUiLang(country) : 'fr'));
  useEffect(() => {
    if (forced) { setLangState(forced); return; }
    let s: string | null = null;
    try { s = localStorage.getItem(LANG_KEY); } catch { /* storage unavailable */ }
    setLangState(resolveUiLang(country, s, readByCountry(), strict));
  }, [forced, country, strict]);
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
      localStorage.removeItem(LANG_COUNTRY_KEY);
    } catch { /* storage unavailable */ }
    setAppLang(l); setLangState(l);
    if (!forced) dispatchEvent(new CustomEvent('sankofa-lang-change', { detail: l }));
  };
  return { lang, setLang, t: DICTS[lang] };
}
