// Lot 4 : registre des lieux de dépôt validés par ville (règles pures, partagées par le moteur, l'écran admin et les tests).
// Rien n'est ouvert sans visa : seul un administrateur global valide, et toute modification d'une voie visée la remet « à vérifier ».
import { COUNTRIES } from './countries';
import { foldCity, type Procedure, type RouteDef, type RouteKind, type RouteStatus } from './authorityRouting';

export const PROCEDURES: Procedure[] = ['CREATION', 'MODIFICATION', 'RADIATION'];
export const PROCEDURE_LABEL: Record<Procedure, string> = { CREATION: 'Création', MODIFICATION: 'Modification', RADIATION: 'Radiation' };
export const KIND_LABEL: Record<RouteKind, string> = { ONE_STOP: 'Guichet', REGISTRY_COURT: 'Greffe du tribunal' };
export const STATUS_LABEL: Record<RouteStatus, string> = { AVAILABLE_VALIDATED: 'Validée', NEEDS_CONFIRMATION: 'À vérifier', UNAVAILABLE: 'Indisponible', LEGALLY_INAPPLICABLE: 'Non applicable' };
/** Une source vérifiée doit être revue au plus tard 12 mois après. */
export const MAX_REVIEW_MONTHS = 12;

export type CircuitInput = {
  country: string; cityLabel: string; kind: RouteKind; authority: string; office: string; court: string;
  procedures: Procedure[]; sourceUrl: string; legalBasis: string; checkedOn: string; reviewBefore: string; note: string;
};
export type Circuit = CircuitInput & { id: string; city: string; status: RouteStatus; validatedAt: string | null; revision: number; updatedAt: string };

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const addMonths = (d: string, m: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };
const isHttps = (v: string) => { try { return new URL(v).protocol === 'https:'; } catch { return false; } };

/** Saisie d'une proposition (toujours enregistrée « à vérifier »). */
export function circuitInputError(i: CircuitInput, today: string): string | null {
  const country = COUNTRIES.find(c => c.code === i.country);
  if (!country) return 'Pays inconnu.';
  if (foldCity(i.cityLabel).length < 2 || i.cityLabel.trim().length > 80) return 'Indique la ville du siège.';
  if (i.kind !== 'ONE_STOP' && i.kind !== 'REGISTRY_COURT') return 'Choisis guichet ou greffe du tribunal.';
  if (i.authority.trim().length < 3 || i.authority.length > 160) return 'Indique le nom de l’autorité.';
  if (i.office.length > 120 || i.court.length > 160 || i.note.length > 500 || i.legalBasis.length > 300) return 'Un champ est trop long.';
  if (!i.procedures.length || i.procedures.some(p => !PROCEDURES.includes(p))) return 'Coche au moins une démarche.';
  if (i.sourceUrl && !isHttps(i.sourceUrl)) return 'La source doit être une adresse https.';
  if (i.checkedOn && (!isDate(i.checkedOn) || i.checkedOn > today)) return 'La date de vérification ne peut pas être dans le futur.';
  if (i.reviewBefore && !isDate(i.reviewBefore)) return 'Date de revue invalide.';
  return null;
}

/** Visa : administrateur global seulement, source https, base légale, tribunal compétent pour un greffe, revue dans les 12 mois. */
export function visaError(c: CircuitInput, target: RouteStatus, opts: { global: boolean; today: string }): string | null {
  if (!opts.global) return 'Seule l’administration globale peut donner le visa.';
  if (target === 'NEEDS_CONFIRMATION') return null;
  const base = circuitInputError(c, opts.today);
  if (base) return base;
  if (!isHttps(c.sourceUrl)) return 'Ajoute la source officielle (https).';
  if (c.legalBasis.trim().length < 3) return 'Indique le texte ou l’instruction qui fonde la décision.';
  if (!c.checkedOn) return 'Indique la date de vérification.';
  if (target !== 'AVAILABLE_VALIDATED') return null;
  const ohada = COUNTRIES.find(x => x.code === c.country)?.ohada ?? false;
  if (c.kind === 'REGISTRY_COURT' && c.court.trim().length < 3) return 'Indique le tribunal compétent (ressort) pour cette ville.';
  if (c.kind === 'REGISTRY_COURT' && !ohada && c.legalBasis.trim().length < 10) return 'Hors OHADA, cite le texte national qui confie ce registre au tribunal.';
  if (!c.reviewBefore || c.reviewBefore <= opts.today) return 'La date de revue doit être dans le futur.';
  if (c.reviewBefore > addMonths(c.checkedOn, MAX_REVIEW_MONTHS)) return `La revue doit avoir lieu au plus tard ${MAX_REVIEW_MONTHS} mois après la vérification.`;
  return null;
}

/** Les champs qui comptent pour le visa : un changement de l'un d'eux remet la voie « à vérifier ». */
export const materialChange = (a: CircuitInput, b: CircuitInput) =>
  (['country', 'cityLabel', 'kind', 'authority', 'office', 'court', 'sourceUrl', 'legalBasis', 'checkedOn', 'reviewBefore'] as const).some(k => String(a[k]).trim() !== String(b[k]).trim())
  || [...a.procedures].sort().join() !== [...b.procedures].sort().join();

/** Voies visées publiées aux clients (jamais les propositions en attente). */
export type PublishedCircuit = { id: string; country: string; city: string; kind: RouteKind; authority: string; office: string; court: string; procedures: Procedure[]; status: RouteStatus; sourceUrl: string; checkedOn: string; reviewBefore: string; note: string };

export function toRouteDef(c: PublishedCircuit): RouteDef {
  return {
    id: `REG-${c.id}`, country: c.country, kind: c.kind, authority: c.kind === 'REGISTRY_COURT' && c.court ? `${c.authority} · ${c.court}` : c.authority, office: c.office,
    coverage: [{ cities: [c.city], status: Object.fromEntries(c.procedures.map(p => [p, c.status])), note: c.note }],
    sourceUrl: c.sourceUrl, checkedOn: c.checkedOn, reviewBefore: c.reviewBefore,
  };
}

/** Les voies visées pour une ville remplacent, pour les mêmes démarches, les règles de départ du même type dans cette ville. */
export function mergeRoutes(builtIn: readonly RouteDef[], published: readonly PublishedCircuit[], country: string, city: string | undefined): RouteDef[] {
  const key = foldCity(city ?? '');
  const mine = published.filter(c => c.country === country && c.city === key);
  const covered = (kind: RouteKind) => new Set(mine.filter(c => c.kind === kind).flatMap(c => c.procedures));
  const trimmed = builtIn.map(r => {
    const done = covered(r.kind);
    if (!done.size) return r;
    return { ...r, coverage: r.coverage.map(cov => (cov.cities === 'ANY' || cov.cities.includes(key)) ? { ...cov, status: Object.fromEntries(Object.entries(cov.status).filter(([p]) => !done.has(p as Procedure))) } : cov) };
  });
  return [...mine.map(toRouteDef), ...trimmed];
}
