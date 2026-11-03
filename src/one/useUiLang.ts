import { useEffect, useState } from 'react';
import { DICTS, isUiLang, type UiLang } from './i18n';

/** `forced` (a country page's official language) takes precedence over the stored choice. */
export function useUiLang(forced?: UiLang) {
  const [lang, setLangState] = useState<UiLang>(forced ?? 'fr');
  useEffect(() => { if (forced) { setLangState(forced); return; } const s = localStorage.getItem('sankofa-lang'); if (isUiLang(s)) setLangState(s); }, [forced]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  const setLang = (l: UiLang) => { if (!forced) localStorage.setItem('sankofa-lang', l); setLangState(l); };
  return { lang, setLang, t: DICTS[lang] };
}
