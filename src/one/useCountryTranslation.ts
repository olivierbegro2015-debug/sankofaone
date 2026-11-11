// Loads machine translations of country-sourced texts for the current interface language and re-renders the caller.
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import type { UiLang } from './i18n';
import { addAutoTranslations } from './appI18n';
import { translateCountryContent } from './translate.functions';

const VERSION = 'v2'; // bump when the translated source list changes
const loaded = new Set<string>();

export function useCountryTranslation(country: string | undefined, lang: UiLang): number {
  const [tick, setTick] = useState(0);
  const run = useServerFn(translateCountryContent);
  useEffect(() => {
    if (!country || !/^[A-Z]{2}$/.test(country)) return;
    const key = `${country}:${lang}`;
    if (loaded.has(key)) return;
    const storeKey = `sankofa.auto.${VERSION}.${key}`;
    try {
      const saved = localStorage.getItem(storeKey);
      if (saved) { addAutoTranslations(lang, JSON.parse(saved)); loaded.add(key); setTick(t => t + 1); return; }
    } catch { /* storage unavailable */ }
    let alive = true;
    run({ data: { country, lang } }).then(map => {
      if (!Object.keys(map).length) return;
      addAutoTranslations(lang, map); loaded.add(key);
      try { localStorage.setItem(storeKey, JSON.stringify(map)); } catch { /* storage full */ }
      if (alive) setTick(t => t + 1);
    }).catch(() => { /* keep source text */ });
    return () => { alive = false; };
  }, [country, lang, run]);
  return tick;
}
