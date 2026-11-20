// Browser-safe per-country creation journey and « À la fin, je reçois » list.
// The 5 Sankofa steps stay the same everywhere (simplification); their details follow each country's law.
// Official documents are always issued by the national authority; Sankofa prepares and follows the file.
import { NATIONAL_FORMALIZATION } from './countries';
import { FORMALITIES, formality } from './countryFormalities';
import { L } from './appI18n';
import './journeyTerms';
import './formalityTerms';

export type ReceiveDoc = { label: string; sub?: string; option?: boolean };
export type JourneyDetail = { title: string; sub: string };

/** Labels of the verified national formalities (src/one/countryFormalities.ts) shown by the journey, for translation. */
export const nationalJourneyLabels = (code: string): string[] => { const f = FORMALITIES[code.toUpperCase()]; return f ? [f.id, f.acts, f.desk, f.result] : []; };

export function authorityShort(code: string): string {
  const f = FORMALITIES[code.toUpperCase()];
  if (f) return L(f.desk);
  const a = NATIONAL_FORMALIZATION[code.toUpperCase()]?.authority;
  return a?.match(/\(([^)]+)\)/)?.[1] ?? L('registre national');
}

/** What the entrepreneur holds at the end, per country: the official outputs named by the national authority. */
export function receiveDocs(code = 'CI'): ReceiveDoc[] {
  const f = formality(code);
  return [...f.docs, { label: 'Mon dossier numérique' }, { label: 'Un accompagnement après la création' }];
}

/** The 5 simplified Sankofa steps; their details are the verified national formalities (identity, acts, desk, outputs). */
export function journeyDetails(code = 'CI'): JourneyDetail[] {
  const f = formality(code);
  return [
    { title: 'Dossier enregistré', sub: L(f.id) },
    { title: 'Contrôle LEGALIS AFRICA', sub: L(f.acts) },
    { title: 'Dépôt auprès de l’autorité', sub: `${L('dépôt')} · ${L(f.desk)}` },
    { title: 'Preuve officielle', sub: L(f.result) },
  ];
}
