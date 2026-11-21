import { describe, expect, it } from 'vitest';
import { NATIONAL_FEES } from '@/one/nationalFees';
import { L, setAppLang, hasCurated } from '@/one/appI18n';

// Rule (Olivier, 21 nov.): official fees are translated everywhere, in every country and interface language.
describe('official fees in every interface language', () => {
  const texts = [...new Set(Object.values(NATIONAL_FEES).flatMap(e => e.fees.flatMap(f => [f.label, f.note]).filter((t): t is string => Boolean(t))))];
  it.each(['en', 'pt', 'es', 'ar'] as const)('every fee label and note has a curated %s translation', lang => {
    expect(texts.filter(t => !hasCurated(t, lang))).toEqual([]);
  });
  it('Nigeria capital note reads in English on an English page', () => {
    setAppLang('en');
    expect(L('Par tranche de 1 000 000 NGN de capital')).toBe('Per 1,000,000 NGN of share capital');
    setAppLang('fr');
  });
});
