// National adaptation of the automatic legal acts (creation pack, contract library, OSC pack) to every OHADA
// member state. Browser-safe and deterministic. The Ivorian models rest on the OHADA Uniform Acts, which apply
// directly in all member states: only national references are rewritten (country, nationality adjective, one-stop
// shop, currency, national-law wording). Any Ivorian-specific citation left after rewriting (Ivorian law numbers,
// DGAT, CIE/SODECI, articles of the Ivorian OSC ordinance, …) withholds that model for the country instead of
// presenting Ivorian law as national law. Non-OHADA countries come in a later phase.
import { COUNTRIES } from './countries';
import { BENIN_WITHHELD_LIBRARY_STEMS } from './beninCreation';

export const NATIONAL_LAW_VERSION = 'SANKOFA-NATIONAL-ACTS-OHADA-2026-11';

export type NationalLaw = {
  name: string; inCountry: string; ofCountry: string; republic: string; ofRepublic: string;
  adj: [string, string, string, string]; // masc. sing., fem. sing., masc. plur., fem. plur.
  authority: string; currency: string; oapi: boolean;
};

const A = (m: string, f = `${m}e`, mp = /s$/.test(m) ? m : `${m}s`, fp = `${f}s`): NationalLaw['adj'] => [m, f, mp, fp];
const N = (name: string, inCountry: string, ofCountry: string, republic: string, ofRepublic: string, adj: NationalLaw['adj'], authority: string, currency = 'FCFA', oapi = true): NationalLaw =>
  ({ name, inCountry, ofCountry, republic, ofRepublic, adj, authority, currency, oapi });

export const NATIONAL_LAW: Record<string, NationalLaw> = {
  CI: N('Côte d’Ivoire', 'en Côte d’Ivoire', 'de Côte d’Ivoire', 'la République de Côte d’Ivoire', 'de la République de Côte d’Ivoire', A('ivoirien', 'ivoirienne'), 'CEPICI'),
  SN: N('Sénégal', 'au Sénégal', 'du Sénégal', 'la République du Sénégal', 'de la République du Sénégal', A('sénégalais'), 'APIX'),
  ML: N('Mali', 'au Mali', 'du Mali', 'la République du Mali', 'de la République du Mali', A('malien', 'malienne'), 'API-Mali'),
  BF: N('Burkina Faso', 'au Burkina Faso', 'du Burkina Faso', 'le Burkina Faso', 'du Burkina Faso', ['burkinabè', 'burkinabè', 'burkinabè', 'burkinabè'], 'CEFORE'),
  NE: N('Niger', 'au Niger', 'du Niger', 'la République du Niger', 'de la République du Niger', A('nigérien', 'nigérienne'), 'Maison de l’entreprise'),
  TG: N('Togo', 'au Togo', 'du Togo', 'la République togolaise', 'de la République togolaise', A('togolais'), 'CFE Togo'),
  BJ: N('Bénin', 'au Bénin', 'du Bénin', 'la République du Bénin', 'de la République du Bénin', A('béninois'), 'APIEx / GUFE'),
  GW: N('Guinée-Bissau', 'en Guinée-Bissau', 'de Guinée-Bissau', 'la République de Guinée-Bissau', 'de la République de Guinée-Bissau', A('bissau-guinéen', 'bissau-guinéenne'), 'CFE Guinée-Bissau'),
  CM: N('Cameroun', 'au Cameroun', 'du Cameroun', 'la République du Cameroun', 'de la République du Cameroun', A('camerounais'), 'CFCE'),
  GA: N('Gabon', 'au Gabon', 'du Gabon', 'la République gabonaise', 'de la République gabonaise', A('gabonais'), 'ANPI-Gabon'),
  CG: N('Congo', 'au Congo', 'du Congo', 'la République du Congo', 'de la République du Congo', A('congolais'), 'ACPCE'),
  CF: N('Centrafrique', 'en Centrafrique', 'de Centrafrique', 'la République centrafricaine', 'de la République centrafricaine', A('centrafricain', 'centrafricaine'), 'GUFE'),
  TD: N('Tchad', 'au Tchad', 'du Tchad', 'la République du Tchad', 'de la République du Tchad', A('tchadien', 'tchadienne'), 'ANIE / GUCE'),
  GQ: N('Guinée équatoriale', 'en Guinée équatoriale', 'de Guinée équatoriale', 'la République de Guinée équatoriale', 'de la République de Guinée équatoriale', A('équato-guinéen', 'équato-guinéenne'), 'VUE'),
  GN: N('Guinée', 'en Guinée', 'de Guinée', 'la République de Guinée', 'de la République de Guinée', A('guinéen', 'guinéenne'), 'APIP', 'GNF'),
  KM: N('Comores', 'aux Comores', 'des Comores', 'l’Union des Comores', 'de l’Union des Comores', A('comorien', 'comorienne'), 'ANPI', 'KMF'),
  CD: N('République démocratique du Congo', 'en République démocratique du Congo', 'de la République démocratique du Congo', 'la République démocratique du Congo', 'de la République démocratique du Congo', A('congolais'), 'GUCE', 'CDF', false),
};

/** Countries whose legal acts are generated automatically (OHADA phase). */
export const autoActsCountry = (code: string | undefined): boolean => Boolean(code && NATIONAL_LAW[code.toUpperCase()] && COUNTRIES.find(c => c.code === code.toUpperCase())?.ohada);

const CI_ = 'C[ôo]te d[’\']Ivoire';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Rewrites Ivorian references of a model text for the given OHADA country. CI returns the text unchanged. */
export function localizeLegalText(text: string, code: string): string {
  const k = code.toUpperCase(); const n = NATIONAL_LAW[k];
  if (!n || k === 'CI') return text;
  const [m, f, mp, fp] = n.adj;
  let t = text
    // Ivorian statutes cited by number → national legislation of the same subject (same legal object, no invented number).
    .replace(/[Ll]oi ivoirienne n° 2015-532, ordonnance n° 2021-902/g, `Code du travail ${m}`)
    .replace(/[Ll]oi ivoirienne n° 2013-546 relative aux transactions électroniques/g, `Législation ${f} relative aux transactions électroniques`)
    .replace(/loi n° 2013-450 relative aux données personnelles/g, `législation ${f} relative à la protection des données personnelles`)
    .replace(/loi ivoirienne n° 2016-555 sur le droit d’auteur/g, `législation ${f} sur le droit d’auteur`)
    .replace(/l[’']ordonnance n° 2024-368(?: du 12 juin 2024)?(?! relative)/g, `la législation ${f} applicable aux organisations de la société civile`)
    // Ivorian authority named in a generic role → the competent national administration.
    .replace(/\b(de|par|auprès de) la DGAT\b/g, '$1 l’administration compétente')
    .replace(/(?<!approuvé par le )ministère chargé de l’Administration du Territoire/g, 'l’administration chargée des associations')
    .replace(/du l’administration chargée/g, 'de l’administration chargée')
    .replace(/la République de C[ÔO]TE D[’']IVOIRE/g, n.republic)
    .replace(/\ben(\s+)C[ÔO]TE D[’']IVOIRE/g, (_m, sp: string) => n.inCountry.replace(' ', sp))
    .replace(new RegExp(`la République de ${CI_}`, 'g'), n.republic)
    .replace(new RegExp(`en ${CI_}`, 'g'), n.inCountry)
    .replace(new RegExp(`de (?:la )?${CI_}`, 'g'), n.ofCountry)
    .replace(/C[ÔO]TE D[’']IVOIRE/g, n.name.toUpperCase())
    .replace(new RegExp(CI_, 'g'), n.name)
    .replace(/\bivoiriennes\b/g, fp).replace(/\bivoirienne\b/g, f).replace(/\bivoiriens\b/g, mp).replace(/\bivoirien\b/g, m)
    .replace(/\bIvoiriennes\b/g, cap(fp)).replace(/\bIvoirienne\b/g, cap(f)).replace(/\bIvoiriens\b/g, cap(mp)).replace(/\bIvoirien\b/g, cap(m))
    .replace(/\bCEPICI\b/g, n.authority)
    // « de la République de … » rewritten for a country without « République » (Burkina Faso) gives « de le … ».
    .replace(/\bde le (?=[A-ZÉ])/g, 'du ').replace(/\bà le (?=[A-ZÉ])/g, 'au ');
  if (n.currency !== 'FCFA') t = t.replace(/\bFCFA\b/g, n.currency);
  if (!n.oapi) t = t.replace(/Accord de Bangui\/OAPI et /g, '');
  return t;
}

/** Ivorian-only content left after rewriting: the model is then withheld for this country. */
export function residualIvorian(text: string, code: string): string[] {
  const k = code.toUpperCase();
  if (k === 'CI') return [];
  const t = text.replace(/\{\{[^{}]*\}\}/g, '');
  const pats: [RegExp, string][] = [
    [/ivoir|C[ôo]te d.Ivoire|C[ÔO]TE D.IVOIRE/i, 'Côte d’Ivoire'], [/\bCEPICI\b/, 'CEPICI'], [/\bDGAT\b|Administration du Territoire/, 'DGAT'],
    [/\bSODECI\b|\bCIE\b|\bCNPS\b/, 'organisme ivoirien'], [/Abidjan/, 'Abidjan'], [/\b(?:loi|ordonnance|décret) n°/i, 'texte national numéroté'],
    [/article 15\.8 du Code du travail/, 'Code du travail ivoirien'], [/art(?:icles?|\.)\s*101 (?:ou|et) 115|modèle type approuvé par le ministère/, 'modèle ministériel ivoirien'],
    [/Journal officiel/, 'publication au Journal officiel'],
  ];
  if (!NATIONAL_LAW[k]?.oapi) pats.push([/OAPI|Bangui/, 'OAPI']);
  return pats.filter(([re]) => re.test(t)).map(([, why]) => why);
}

/** Models withheld outside Côte d'Ivoire because they rest on Ivorian-only rules (kept in sync with
 *  residualIvorian by nationalLaw.test.ts over the real Word models). */
export const WITHHELD = {
  contracts: ['RH02'], // indemnité de fin de CDD fixée par le Code du travail ivoirien
  contractsNoOapi: ['DIG08'], // licence de marque OAPI : la RD Congo n'est pas membre de l'OAPI
  library: ['21_DEMANDE_PUBLICATION_JO_OSC'],
  osc: ['OSC-001', 'OSC-050', 'OSC-051', 'OSC-052', 'OSC-053', 'OSC-073', 'OSC-074'],
} as const;

export function contractAvailable(id: string, code: string): boolean {
  const k = code.toUpperCase();
  if (k === 'CI') return true;
  if (!autoActsCountry(k)) return false;
  if ((WITHHELD.contracts as readonly string[]).includes(id)) return false;
  return !(NATIONAL_LAW[k]!.oapi === false && (WITHHELD.contractsNoOapi as readonly string[]).includes(id));
}
export const libraryTemplateAvailable = (stem: string, code: string) => code.toUpperCase() === 'CI' || (autoActsCountry(code) && !(WITHHELD.library as readonly string[]).includes(stem) && !(code.toUpperCase() === 'BJ' && BENIN_WITHHELD_LIBRARY_STEMS.some(key => key === stem)));
export const oscTemplateAvailable = (osc: string, code: string) => code.toUpperCase() === 'CI' || (autoActsCountry(code) && !(WITHHELD.osc as readonly string[]).includes(osc));
