// Creation documents in the CEPICI layout for the other OHADA states (browser-safe, deterministic).
// The CEPICI Word models rest on the OHADA Uniform Acts: they are reused without the CEPICI logo and with every
// Ivorian reference rewritten for the country (nationalLaw.ts); a model still citing Ivorian law is withheld.
// The CEPICI PDF forms carry the Ivorian arms and the CEPICI address, so they are never reused: a Sankofa One
// information sheet with the same headings and the OHADA sworn statement (AUDCG art. 47) take their place.
// These are never presented as the form of a national one-stop shop: they are unofficial drafts to validate.
import { CEPICI_FORM_LABEL, officialFormsForRoute, type CepiciFormKey } from './cepiciForms';
import { autoActsCountry } from './nationalLaw';

export const CEPICI_FORMAT_VERSION = 'FORMAT-GUICHET-OHADA-2026-11-23';

/** OHADA states (Côte d'Ivoire excluded) whose creation documents follow the CEPICI layout, enabled one at a time. */
export const CEPICI_FORMAT_COUNTRIES: readonly string[] = ['SN'];

export const cepiciFormatCountry = (code: string | undefined): boolean => {
  const k = (code ?? '').toUpperCase();
  return k !== 'CI' && autoActsCountry(k) && CEPICI_FORMAT_COUNTRIES.includes(k);
};

export type FormatKey = 'FICHE_PP' | 'FICHE_PM' | 'DSH_OHADA' | Exclude<CepiciFormKey, 'FU_PP' | 'FU_PM' | 'DSH'>;

/** The greffe's deposit reports cite an Ivorian decree and the Abidjan court of appeal: withheld outside Côte d'Ivoire. */
export const FORMAT_WITHHELD: readonly CepiciFormKey[] = ['PV_DEPOT_SSP', 'PV_DEPOT_NOTARIE'];

export const FORMAT_LABEL: Record<FormatKey, string> = {
  ...(CEPICI_FORM_LABEL as Record<Exclude<CepiciFormKey, 'FU_PP' | 'FU_PM' | 'DSH'>, string>),
  FICHE_PP: 'Fiche de renseignements pour l’immatriculation — personne physique',
  FICHE_PM: 'Fiche de renseignements pour l’immatriculation — personne morale',
  DSH_OHADA: 'Déclaration sur l’honneur (article 47 AUDCG)',
};

/** Documents of a route in the CEPICI layout, in filing order (same set as in Côte d'Ivoire minus the withheld ones). */
export function formatFormsForRoute(route: string | null): FormatKey[] {
  return officialFormsForRoute(route)
    .filter(k => !FORMAT_WITHHELD.includes(k))
    .map(k => (k === 'FU_PP' ? 'FICHE_PP' : k === 'FU_PM' ? 'FICHE_PM' : k === 'DSH' ? 'DSH_OHADA' : k));
}

const BLANK = '……………………';

/** Rewrites specific to the CEPICI Word models, applied before localizeLegalText (CI keeps the text unchanged). */
export function localizeFormParagraph(text: string, code: string): string {
  if (code.toUpperCase() === 'CI') return text;
  return text
    // Ivorian ordinance on SARL capital cited next to the OHADA article: only the OHADA reference is kept.
    .replace(/,\s*Art 6 de l[’']Ordonnance N° 2014-\s*$/, ')')
    .replace(/^\s*161- du 02 avril 2014 relative à la formes des statuts[\s\S]*\)\s*$/, '')
    // The seat city is not known in advance: the printed Ivorian city becomes a blank.
    .replace(/\bABIDJAN\b/g, BLANK).replace(/\bAbidjan\b/g, BLANK);
}
