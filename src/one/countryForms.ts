// Browser-safe: which legal forms a person may choose in each country (Olivier, 20 nov. 2026).
// OHADA states keep the AUSCGIE forms (SARL, SARLU, SAS, SASU, SA, coopératives…). Outside OHADA the SAS/SASU and the
// other OHADA-only forms are replaced by the country's own private company form, taken from the verified GLOBAL_LAW entry;
// the individual business is offered only where its national regime was verified. Internally the national private
// company keeps the code 'SARL' so the existing dossier, document and payment rules keep working; its name always comes
// from GLOBAL_LAW. Stored data is never rewritten: an old SAS outside OHADA is simply shown under the national name.
import { COUNTRIES } from './countries';
import { GLOBAL_LAW } from './globalLaw';

/** Forms that exist only under the OHADA Uniform Act (or are not generated outside OHADA). */
export const OHADA_ONLY_FORMS = ['SARLU', 'SAS', 'SASU', 'SA', 'SCOOPS', 'COOP-CA', 'ENTREPRENANT'] as const;
/** Internal code of the national private company outside OHADA. */
export const NATIONAL_COMPANY_CODE = 'SARL';
const COMPANY_CODES = ['SARL', 'SARLU', 'SAS', 'SASU', 'SA'];

export const isOhadaCountry = (country: string | undefined): boolean =>
  Boolean(country && COUNTRIES.some(c => c.code === country.toUpperCase() && c.ohada));

/** True when the form may be chosen for a new business or dossier in this country. */
export function formAllowed(code: string, country: string | undefined): boolean {
  if (!country || isOhadaCountry(country)) return true;
  if ((OHADA_ONLY_FORMS as readonly string[]).includes(code)) return false;
  if (code === 'EI') return Boolean(GLOBAL_LAW[country.toUpperCase()]?.soleTrader);
  return true;
}

/** Company and individual forms offered in a non-OHADA country, with their national names (null in OHADA states). */
export function nationalFormOptions(country: string | undefined): { code: string; label: string }[] | null {
  if (!country || isOhadaCountry(country)) return null;
  const l = GLOBAL_LAW[country.toUpperCase()];
  if (!l) return [];
  return [
    { code: NATIONAL_COMPANY_CODE, label: l.form },
    ...(l.soleTrader ? [{ code: 'EI', label: l.soleTrader }] : []),
  ];
}

/** National name of a stored form outside OHADA; the code itself (or the caller's label) elsewhere. */
export function formName(code: string, country: string | undefined, fallback?: string): string {
  if (country && !isOhadaCountry(country)) {
    const l = GLOBAL_LAW[country.toUpperCase()];
    if (l && COMPANY_CODES.includes(code)) return l.form;
    if (l?.soleTrader && code === 'EI') return l.soleTrader;
  }
  return fallback ?? code;
}

/** Default company form when a person starts: SARLU in OHADA states, the national private company elsewhere. */
export const defaultCompanyForm = (country: string | undefined): string => (isOhadaCountry(country) ? 'SARLU' : NATIONAL_COMPANY_CODE);

export const FORM_NOT_IN_COUNTRY = 'Cette forme n’existe pas dans ce pays : choisis la forme de société du pays.';
