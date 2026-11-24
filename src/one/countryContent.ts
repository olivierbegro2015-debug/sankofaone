// Browser-safe list of country-sourced texts (national documents, forms, authorities, journey labels) and the rule
// deciding which ones need a machine translation for a given interface language.
import type { UiLang } from './i18n';
import { hasCurated } from './appI18n';
import './v5/homeStrings';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { NATIONAL_FORMALIZATION } from './countries';
import { NATIONAL_FEES } from './nationalFees';
import { countryLocal } from './countryLocal';
import { nationalJourneyLabels, receiveDocs } from './countryJourney';
import { officialLang } from './simulator';
import { serviceLevel } from './serviceLevel';

export function countryContentStrings(code: string): string[] {
  const d = NATIONAL_DOCUMENTS[code];
  const local = countryLocal(code, 'fr');
  const out = [
    ...(d ? [d.authority, d.scope, ...d.documents] : []),
    NATIONAL_FORMALIZATION[code]?.authority,
    ...(NATIONAL_FEES[code] ? [...NATIONAL_FEES[code].documents, NATIONAL_FEES[code].notice, ...NATIONAL_FEES[code].fees.flatMap(f => [f.label, f.note])] : []),
    ...local.forms, ...local.steps,
    ...nationalJourneyLabels(code),
    ...receiveDocs(code).flatMap(r => [r.label, r.sub]),
    ...(() => { const s = serviceLevel(code); return ['Niveau de service', s.label, s.summary, ...s.does, ...s.doesNot]; })(),
  ];
  return [...new Set(out.filter((x): x is string => Boolean(x && x.trim())))];
}

const FRENCH = /[éèêàçù’]|\b(et|ou|du|des|de la|le|les|selon|jours?|préparée?s?|pièce|carte|statuts|numéro)\b/i;

/** Curated French-keyed rows win; other texts are written in the country's official language (or English). */
export function needsAutoTranslation(text: string, lang: UiLang, country: string): boolean {
  if (hasCurated(text)) return !hasCurated(text, lang);
  const official = officialLang(country);
  // Verified formalities are written in French around national terms (« Certificate of Incorporation et TIN »).
  if (lang !== 'fr' && FRENCH.test(text)) return true;
  // Countries defaulting to French (bilingual RW, MU, SC…) may list texts in English: let the translator decide.
  return official === 'fr' || lang !== official;
}

export const autoTranslationTargets = (code: string, lang: UiLang): string[] =>
  countryContentStrings(code).filter(t => needsAutoTranslation(t, lang, code));
