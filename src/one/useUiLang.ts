import { useEffect, useState } from 'react';
import { DICTS, isUiLang, type UiLang } from './i18n';

export function useUiLang() {
  const [lang, setLangState] = useState<UiLang>('fr');
  useEffect(() => { const s = localStorage.getItem('sankofa-lang'); if (isUiLang(s)) setLangState(s); }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  const setLang = (l: UiLang) => { localStorage.setItem('sankofa-lang', l); setLangState(l); };
  return { lang, setLang, t: DICTS[lang] };
}
