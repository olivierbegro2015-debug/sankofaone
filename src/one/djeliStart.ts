// Langue de départ de la page Djeli d'un pays (rendu serveur et navigateur identiques).
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, officialLang } from './simulator';

export type DjeliKind = 'fr' | 'modern' | 'trad';
/** Langue officielle par défaut ; une langue demandée n'est retenue que si elle existe pour ce pays. */
export function djeliStart(country: string, requested?: string): { lang: string; kind: DjeliKind } {
  const official = officialLang(country);
  if (!requested || requested === official) return { lang: official, kind: 'fr' };
  if ((COUNTRY_LANGUAGES[country] ?? []).includes(requested)) return { lang: requested, kind: 'trad' };
  if (INTERNATIONAL_LANGS.includes(requested)) return { lang: requested, kind: 'modern' };
  return { lang: official, kind: 'fr' };
}
