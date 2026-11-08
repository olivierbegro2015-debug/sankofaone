// Back-office regulatory supervision (cahier additionnel § back-office): rules to validate, stale versions,
// machine translations to review. Browser-safe and deterministic; integrations come from supervision.functions.ts.
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { CAPABILITY_VERSION } from './countryCapability';
import { SERVICE_LEVEL_VERSION, serviceLevel } from './serviceLevel';
import { GUIDANCE_VERSION } from './guidance';
import { PERSONAS } from './djeliPersona';
import { autoTranslationTargets } from './countryContent';
import type { UiLang } from './i18n';

/** Rule sets with the date they were last checked; older than 180 days = to review. */
export const RULE_SETS: { id: string; label: string; checkedOn: string }[] = [
  { id: 'capability', label: 'Capacités par pays (Country Packs)', checkedOn: CAPABILITY_VERSION },
  { id: 'service', label: 'Niveaux de service par pays', checkedOn: SERVICE_LEVEL_VERSION },
  { id: 'guidance', label: 'Prochaine action et passeport de confiance', checkedOn: GUIDANCE_VERSION.replace('SANKOFA-GUIDANCE-', '') + '-01' },
];
export const STALE_DAYS = 180;
export const isStale = (checkedOn: string, now = new Date()) => (now.getTime() - Date.parse(checkedOn)) / 86_400_000 > STALE_DAYS;

export type SupervisionRow = { country: string; name: string; issues: string[] };

/** Per-country items needing a human check. */
export function countryIssues(): SupervisionRow[] {
  return COUNTRIES.map(c => {
    const issues: string[] = [];
    if (!NATIONAL_FORMALIZATION[c.code]?.confirmed) issues.push('Organisme de création non confirmé');
    if (serviceLevel(c.code).tier === 'INFORMATION') issues.push('Liste nationale des pièces sans source officielle');
    if ((PERSONAS[c.code] as { review?: boolean } | undefined)?.review) issues.push('Nom de l’assistant à valider par un locuteur');
    return { country: c.code, name: c.name, issues };
  }).filter(r => r.issues.length);
}

/** Number of country texts shown through machine translation, per country, for one language. */
export function machineTranslations(lang: UiLang): { country: string; name: string; count: number }[] {
  return COUNTRIES.map(c => ({ country: c.code, name: c.name, count: autoTranslationTargets(c.code, lang).length })).filter(r => r.count > 0).sort((a, b) => b.count - a.count);
}
