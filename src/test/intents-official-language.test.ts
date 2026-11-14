import { describe, expect, it } from 'vitest';
import '@/one/v5/strings';
import { L, setAppLang } from '@/one/appI18n';
import { COUNTRIES } from '@/one/countries';
import { officialUiLang } from '@/one/i18n';
import { INTENTS } from '@/one/intake';
import { officialLang } from '@/one/simulator';

// « Aujourd’hui, tu veux… » and its three cards (home page and simulator) must appear in each country's official language.
const BLOCK = ['Aujourd’hui, tu veux…', 'Diagnostic rapide · sans compte', 'Choisis ta situation : la suite s’adapte, sans pièce d’identité ni paiement.', ...INTENTS.flatMap(i => [i.title, i.text])];
const EXPECTED: Record<string, string> = { NG: 'en', KE: 'en', RW: 'en', MU: 'en', SC: 'en', EG: 'ar', MA: 'ar', SO: 'ar', AO: 'pt', CV: 'pt', GW: 'pt', GQ: 'es', CI: 'fr', SN: 'fr', CM: 'fr' };

describe('Aujourd’hui, tu veux… in the official language', () => {
  it('maps sample countries to their official interface language', () => {
    for (const [c, l] of Object.entries(EXPECTED)) expect(officialUiLang(c)).toBe(l);
  });
  it('has a curated translation of every line for every non-French country', () => {
    const missing: string[] = [];
    for (const c of COUNTRIES) {
      const lang = officialUiLang(c.code);
      if (lang === 'fr') continue;
      setAppLang(lang);
      for (const fr of BLOCK) { const out = L(fr); if (!out.trim() || out === fr) missing.push(`${c.code}/${lang}: ${fr}`); }
    }
    setAppLang('fr');
    expect(missing).toEqual([]);
  });
  it('gives Djeli the same default language as the interface in every country', () => {
    expect(COUNTRIES.filter(c => officialLang(c.code) !== officialUiLang(c.code)).map(c => c.code)).toEqual([]);
  });
  it('shows the three cards in the expected wording', () => {
    setAppLang('en'); expect(L('Aujourd’hui, tu veux…')).toBe('Today, you want to…');
    setAppLang('pt'); expect(L('Je veux créer une activité')).toBe('Quero criar uma atividade');
    setAppLang('es'); expect(L('Mon entreprise est déjà enregistrée')).toBe('Mi empresa ya está registrada');
    setAppLang('ar'); expect(L('Aujourd’hui, tu veux…')).toBe('اليوم، تريد…');
    setAppLang('fr'); expect(L('Aujourd’hui, tu veux…')).toBe('Aujourd’hui, tu veux…');
  });
});
