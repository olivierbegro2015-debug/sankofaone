// Formulaires officiels CEPICI remplis automatiquement (Côte d’Ivoire). Navigateur et serveur.
// Chaque référence OFF-xxx de la bibliothèque est rattachée au fichier officiel embarqué côté serveur ;
// les listes de pièces restent des liens vers l’original ; dans les PV de dépôt, seule la partie du requérant est remplie
// (numéros de PV et de RCCM, date et signature du greffier restent au greffe).
import { LIBRARY_ROUTES } from './cepiciLibrary';

export type CepiciFormKey = 'DSH' | 'FU_PP' | 'FU_PM' | 'LISTE_DIRIGEANT' | 'DSV'
  | 'STATUTS_SARLU_NUMERAIRE' | 'STATUTS_SARLU_NATURE' | 'STATUTS_SARLU_MIXTE' | 'STATUTS_SARL_NUMERAIRE' | 'STATUTS_SARL_NATURE' | 'STATUTS_SARL_MIXTE'
  | 'PV_DEPOT_SSP' | 'PV_DEPOT_NOTARIE';

export const CEPICI_FORM_LABEL: Record<CepiciFormKey, string> = {
  DSH: 'Déclaration sur l’honneur',
  FU_PP: 'Formulaire unique d’immatriculation — personne physique',
  FU_PM: 'Formulaire unique d’immatriculation — personne morale',
  LISTE_DIRIGEANT: 'Liste des dirigeants',
  DSV: 'Déclaration de souscription et de versement',
  STATUTS_SARLU_NUMERAIRE: 'Statuts types SARL unipersonnelle — apports en numéraire',
  STATUTS_SARLU_NATURE: 'Statuts types SARL unipersonnelle — apports en nature',
  STATUTS_SARLU_MIXTE: 'Statuts types SARL unipersonnelle — apports mixtes',
  STATUTS_SARL_NUMERAIRE: 'Statuts types SARL pluripersonnelle — apports en numéraire',
  STATUTS_SARL_NATURE: 'Statuts types SARL pluripersonnelle — apports en nature',
  STATUTS_SARL_MIXTE: 'Statuts types SARL pluripersonnelle — apports mixtes',
  PV_DEPOT_SSP: 'Procès-verbal de dépôt — acte sous seing privé (partie du requérant)',
  PV_DEPOT_NOTARIE: 'Procès-verbal de dépôt — acte notarié (partie du requérant)',
};

/** Référence officielle de la bibliothèque → formulaire officiel rempli automatiquement. */
export const OFFICIAL_FILLED: Record<string, CepiciFormKey> = {
  'OFF-001': 'DSH', 'OFF-006': 'DSH', 'OFF-010': 'DSH', 'OFF-024': 'DSH',
  'OFF-003': 'FU_PP', 'OFF-011': 'FU_PM', 'OFF-025': 'FU_PM',
  'OFF-007': 'LISTE_DIRIGEANT', 'OFF-012': 'LISTE_DIRIGEANT', 'OFF-026': 'LISTE_DIRIGEANT',
  'OFF-013': 'DSV',
  'OFF-016': 'STATUTS_SARLU_NUMERAIRE', 'OFF-017': 'STATUTS_SARLU_NATURE', 'OFF-018': 'STATUTS_SARLU_MIXTE',
  'OFF-019': 'STATUTS_SARL_NUMERAIRE', 'OFF-020': 'STATUTS_SARL_NATURE', 'OFF-021': 'STATUTS_SARL_MIXTE',
  'OFF-033': 'PV_DEPOT_NOTARIE', 'OFF-035': 'PV_DEPOT_SSP',
};

/** Sankofa models replaced by the official CEPICI form of the same nature (never produced twice). */
export const REPLACED_BY_OFFICIAL: Record<string, CepiciFormKey> = { '05_LISTE_DIRIGEANTS': 'LISTE_DIRIGEANT', '09_DSV_PROJET_NON_NOTARIE': 'DSV' };

/** Prefix of every stored filled official form; documentStatus() relies on it. */
export const OFFICIAL_FORM_PREFIX = 'Formulaire officiel CEPICI';

/**
 * Official forms filled for a route, in filing order. The sworn statement (AUDCG art. 47) is due by every person
 * registered at the RCCM, so it is added to every CEPICI route. Every SARL route also gets the official list of
 * managers, and cash contributions (numéraire or mixed, private deed) the official subscription and payment statement.
 */
export function officialFormsForRoute(route: string | null): CepiciFormKey[] {
  const r = route ? LIBRARY_ROUTES[route] : undefined;
  if (!route || !r || !r.authority.startsWith('CEPICI')) return [];
  const listed = r.official.map(ref => OFFICIAL_FILLED[ref]).filter((k): k is CepiciFormKey => Boolean(k));
  const sarl = route.startsWith('SARL');
  const cash = /^SARLU?_SSP_(NUMERAIRE|MIXTE)$/.test(route);
  const wanted: CepiciFormKey[] = [route === 'EI' ? 'FU_PP' : 'FU_PM', 'DSH', ...(sarl ? ['LISTE_DIRIGEANT' as const] : []), ...(cash ? ['DSV' as const] : []), ...listed];
  return wanted.filter((k, i) => wanted.indexOf(k) === i);
}

/** Sankofa models still produced for a route once the official forms cover the rest. */
export function privateStemsForRoute(route: string | null, official: CepiciFormKey[]): string[] {
  const r = route ? LIBRARY_ROUTES[route] : undefined;
  return (r?.private ?? []).filter(stem => { const k = REPLACED_BY_OFFICIAL[stem]; return !k || !official.includes(k); });
}
