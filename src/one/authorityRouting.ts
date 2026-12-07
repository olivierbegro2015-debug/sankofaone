// Choix de l'autorité de dépôt (cahier V4.1, règles ROUT-01 à ROUT-07) : module pur, versionné, sans réseau.
// Une voie n'est proposée que si elle est validée pour la ville du siège, la forme et la démarche ; sinon « à vérifier ».
// Ne crée aucun statut de dépôt et n'autorise aucune opération externe : l'équipe confirme toujours la voie avant de déposer.
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';

export const AUTHORITY_ROUTING_VERSION = 'ROUT-2026-11-23';

export type RouteStatus = 'AVAILABLE_VALIDATED' | 'NEEDS_CONFIRMATION' | 'UNAVAILABLE' | 'LEGALLY_INAPPLICABLE';
export type RouteKind = 'ONE_STOP' | 'REGISTRY_COURT';
export type Procedure = 'CREATION' | 'MODIFICATION' | 'RADIATION';
export type Decision = 'PROPOSE' | 'CHOOSE' | 'VERIFY' | 'NEED_CITY' | 'ENTREPRENANT_PORTAL' | 'OTHER_AUTHORITY';

/** Formes inscrites au RCCM (sociétés commerciales, GIE, commerçant personne physique). */
const RCCM_FORMS = new Set(['SARL', 'SARLU', 'SAS', 'SASU', 'SA', 'SNC', 'SCS', 'GIE', 'EI']);
/** Associations, ONG et fondations : autre autorité (pas le RCCM). */
const OTHER_AUTHORITY_FORMS = new Set(['ASSOCIATION', 'ONG', 'FONDATION']);

type Coverage = { cities: readonly string[] | 'ANY'; status: Partial<Record<Procedure, RouteStatus>>; note: string };
export type RouteDef = {
  id: string; country: string; kind: RouteKind; authority: string; office: string;
  /** Première couverture qui correspond à la ville gagne ; aucune = voie hors sujet pour cette ville. */
  coverage: Coverage[];
  sourceUrl: string; checkedOn: string; reviewBefore: string;
};

/** Communes du district d'Abidjan (même liste que la règle du siège). */
export const ABIDJAN_DISTRICT = ['abidjan', 'abobo', 'adjame', 'attecoube', 'cocody', 'koumassi', 'marcory', 'plateau', 'port-bouet', 'treichville', 'yopougon', 'anyama', 'bingerville', 'songon'] as const;

/**
 * Circuits connus en Côte d'Ivoire. Seule la voie que SANKOFA ONE utilise déjà (CEPICI Abidjan pour une création à Abidjan,
 * greffe du Tribunal de commerce d'Abidjan pour une modification) est validée ; le reste attend le visa de l'équipe (lot 4).
 */
export const CI_ROUTES: readonly RouteDef[] = [
  { id: 'CI-CEPICI-ABIDJAN', country: 'CI', kind: 'ONE_STOP', authority: 'CEPICI · guichet unique', office: 'Abidjan',
    coverage: [
      { cities: ABIDJAN_DISTRICT, status: { CREATION: 'AVAILABLE_VALIDATED' }, note: 'Le guichet reçoit le dossier et le transmet au greffe, aux impôts et à la CNPS.' },
      { cities: 'ANY', status: { CREATION: 'NEEDS_CONFIRMATION' }, note: 'Pour un siège hors d’Abidjan, l’équipe vérifie que ce guichet reçoit le dossier.' },
    ],
    sourceUrl: 'https://cepici.ci/infos-creation-entreprise', checkedOn: '2026-11-23', reviewBefore: '2027-05-23' },
  { id: 'CI-CEPICI-BOUAKE', country: 'CI', kind: 'ONE_STOP', authority: 'CEPICI · bureau régional', office: 'Bouaké',
    coverage: [{ cities: ['bouake'], status: { CREATION: 'NEEDS_CONFIRMATION' }, note: 'Bureau régional récent : les dossiers qu’il reçoit sont à confirmer.' }],
    sourceUrl: 'https://cepici.ci/infos-creation-entreprise', checkedOn: '2026-11-23', reviewBefore: '2027-05-23' },
  { id: 'CI-GREFFE-TC-ABIDJAN', country: 'CI', kind: 'REGISTRY_COURT', authority: 'Greffe du Tribunal de commerce d’Abidjan', office: 'Abidjan',
    coverage: [{ cities: ABIDJAN_DISTRICT, status: { CREATION: 'NEEDS_CONFIRMATION', MODIFICATION: 'AVAILABLE_VALIDATED', RADIATION: 'NEEDS_CONFIRMATION' }, note: 'Le greffe tient le RCCM d’Abidjan. Le dépôt direct d’une création y est à confirmer.' }],
    sourceUrl: 'https://tribunalcommerceabidjan.ci/formalite_imm', checkedOn: '2026-11-23', reviewBefore: '2027-05-23' },
  { id: 'CI-GREFFE-LOCAL', country: 'CI', kind: 'REGISTRY_COURT', authority: 'Greffe du tribunal compétent pour ta ville', office: '',
    coverage: [
      { cities: ABIDJAN_DISTRICT, status: {}, note: '' },
      { cities: 'ANY', status: { CREATION: 'NEEDS_CONFIRMATION', MODIFICATION: 'NEEDS_CONFIRMATION', RADIATION: 'NEEDS_CONFIRMATION' }, note: 'L’équipe vérifie le tribunal dont dépend ta ville et s’il reçoit ce dossier.' },
    ],
    sourceUrl: 'https://rccm.ohada.org/staticPage/index?alias=immRC&lang=fr', checkedOn: '2026-11-23', reviewBefore: '2027-05-23' },
];

export const foldCity = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s_]+/g, '-');

export type RouteInput = { country: string; city?: string | undefined; legalForm: string; procedure: Procedure; entreprenant?: boolean; today: string };
export type RouteOption = { id: string; kind: RouteKind; authority: string; office: string; status: RouteStatus; note: string; expired: boolean; sourceUrl: string; checkedOn: string };
export type RouteResult = { version: string; decision: Decision; options: RouteOption[]; proposed: RouteOption[] };

/** Voies génériques hors Côte d'Ivoire : autorité nationale enregistrée, greffe (OHADA) ou tribunal exclu sans texte (hors OHADA). */
function genericRoutes(country: string): RouteDef[] {
  const ohada = COUNTRIES.find(c => c.code === country)?.ohada ?? false;
  const nat = NATIONAL_FORMALIZATION[country];
  const routes: RouteDef[] = [];
  if (nat) routes.push({ id: `${country}-NATIONAL`, country, kind: 'ONE_STOP', authority: nat.authority, office: '', sourceUrl: nat.source, checkedOn: '', reviewBefore: '',
    coverage: [{ cities: 'ANY', status: { CREATION: 'NEEDS_CONFIRMATION', MODIFICATION: 'NEEDS_CONFIRMATION', RADIATION: 'NEEDS_CONFIRMATION' }, note: 'Bureaux et ressorts de ce pays à cartographier par l’équipe.' }] });
  routes.push(ohada
    ? { id: `${country}-GREFFE`, country, kind: 'REGISTRY_COURT', authority: 'Greffe de la juridiction compétente (OHADA)', office: '', sourceUrl: 'https://rccm.ohada.org/staticPage/index?alias=immRC&lang=fr', checkedOn: '', reviewBefore: '',
        coverage: [{ cities: 'ANY', status: { CREATION: 'NEEDS_CONFIRMATION', MODIFICATION: 'NEEDS_CONFIRMATION', RADIATION: 'NEEDS_CONFIRMATION' }, note: 'Ressort et recevabilité à confirmer.' }] }
    : { id: `${country}-COURT`, country, kind: 'REGISTRY_COURT', authority: 'Tribunal', office: '', sourceUrl: '', checkedOn: '', reviewBefore: '',
        coverage: [{ cities: 'ANY', status: { CREATION: 'LEGALLY_INAPPLICABLE', MODIFICATION: 'LEGALLY_INAPPLICABLE', RADIATION: 'LEGALLY_INAPPLICABLE' }, note: 'Aucun texte national vérifié ne confie ce registre à un tribunal.' }] });
  return routes;
}

export const routesFor = (country: string): readonly RouteDef[] => country === 'CI' ? CI_ROUTES : genericRoutes(country);

/** ROUT-01 à ROUT-07 : classe chaque voie puis décide (une validée → proposée ; plusieurs → choix ; aucune → vérification). */
export function chooseAuthority(input: RouteInput, routes: readonly RouteDef[] = routesFor(input.country)): RouteResult {
  const empty = (decision: Decision): RouteResult => ({ version: AUTHORITY_ROUTING_VERSION, decision, options: [], proposed: [] });
  if (input.country === 'CI' && input.entreprenant) return empty('ENTREPRENANT_PORTAL');
  if (OTHER_AUTHORITY_FORMS.has(input.legalForm) || !RCCM_FORMS.has(input.legalForm)) return empty('OTHER_AUTHORITY');
  const city = foldCity(input.city ?? '');
  if (!city) return empty('NEED_CITY');
  const options: RouteOption[] = [];
  for (const r of routes) {
    if (r.country !== input.country) continue;
    const cov = r.coverage.find(c => c.cities === 'ANY' || c.cities.includes(city));
    const base = cov?.status[input.procedure];
    if (!cov || !base) continue;
    const expired = Boolean(r.reviewBefore) && input.today > r.reviewBefore;
    const status: RouteStatus = base === 'AVAILABLE_VALIDATED' && expired ? 'NEEDS_CONFIRMATION' : base;
    options.push({ id: r.id, kind: r.kind, authority: r.authority, office: r.office, status, note: expired && base === 'AVAILABLE_VALIDATED' ? 'Source à revoir : l’équipe la vérifie à nouveau avant le dépôt.' : cov.note, expired, sourceUrl: r.sourceUrl, checkedOn: r.checkedOn });
  }
  const proposed = options.filter(o => o.status === 'AVAILABLE_VALIDATED');
  const shown = options.filter(o => o.status !== 'LEGALLY_INAPPLICABLE' && o.status !== 'UNAVAILABLE');
  return { version: AUTHORITY_ROUTING_VERSION, decision: proposed.length === 1 ? 'PROPOSE' : proposed.length > 1 ? 'CHOOSE' : 'VERIFY', options: shown, proposed };
}
