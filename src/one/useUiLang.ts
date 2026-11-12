import { useEffect, useState } from 'react';
import { DICTS, isUiLang, officialUiLang, type UiLang } from './i18n';
import { setAppLang } from './appI18n';

const LANG_KEY = 'sankofa-lang';
const LANG_COUNTRY_KEY = 'sankofa-lang-country';

/** Language to show: the visitor's explicit choice wins everywhere (a French- or Arabic-speaking client may live in an English- or Portuguese-speaking country); without a choice, the country's official language. */
export function resolveUiLang(country: string | undefined, stored: string | null, _storedCountry?: string | null): UiLang {
  if (isUiLang(stored)) return stored;
  const c = country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : undefined;
  return c ? officialUiLang(c) : 'fr';
}

/**
 * `forced` (a country page's official language) takes precedence over the stored choice.
 * `country`: when given, the page follows that country's official language unless the visitor chose another one on that country.
 * The translation language is applied before any text of the caller is rendered.
 */
export function useUiLang(forced?: UiLang, country?: string) {
  const [lang, setLangState] = useState<UiLang>(forced ?? (country ? officialUiLang(country) : 'fr'));
  useEffect(() => {
    if (forced) { setLangState(forced); return; }
    let s: string | null = null, sc: string | null = null;
    try { s = localStorage.getItem(LANG_KEY); sc = localStorage.getItem(LANG_COUNTRY_KEY); } catch { /* storage unavailable */ }
    setLangState(resolveUiLang(country, s, sc));
  }, [forced, country]);
  useEffect(() => {
    if (forced) return;
    const sync = (e: Event) => { const l = (e as CustomEvent<string>).detail; if (isUiLang(l)) setLangState(l); };
    addEventListener('sankofa-lang-change', sync);
    return () => removeEventListener('sankofa-lang-change', sync);
  }, [forced]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  setAppLang(lang);
  const setLang = (l: UiLang) => {
    if (!forced) try { localStorage.setItem(LANG_KEY, l); if (country) localStorage.setItem(LANG_COUNTRY_KEY, country.toUpperCase()); else localStorage.removeItem(LANG_COUNTRY_KEY); } catch { /* storage unavailable */ }
    setAppLang(l); setLangState(l);
    if (!forced) dispatchEvent(new CustomEvent('sankofa-lang-change', { detail: l }));
  };
  return { lang, setLang, t: DICTS[lang] };
}
