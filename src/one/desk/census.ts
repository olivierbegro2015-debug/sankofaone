// Guichet numérique V6.1 : recensement express (3 écrans), orientation déterministe et détection des doublons.
// Browser-safe: the same checks run in the screens and in the engine. Nothing here gives a legal status:
// the orientation is a proposal the agent confirms, and a census never creates a registered company.
import { isPhoneNumber } from '../entrepreneurStatus';
import { DESK_FORM_LABELS, DESK_LEGAL_FORMS } from '../agencyDesk';
import { FORM_NOT_IN_COUNTRY, formAllowed, nationalFormOptions } from '../countryForms';

export const CENSUS_INFO_VERSION = 'desk-census-info-2026-11';
export const CHANNELS = [
  { id: 'DESK', label: 'Au guichet' }, { id: 'FIELD', label: 'Sur le terrain' }, { id: 'CAMPAIGN', label: 'Pendant une campagne' },
  { id: 'PARTNER', label: 'Par un partenaire' }, { id: 'SELF', label: 'Venu seul' },
] as const;
export type Channel = (typeof CHANNELS)[number]['id'];
export const SECTORS = [
  { id: 'COMMERCE', label: 'Commerce' }, { id: 'AGRI', label: 'Agriculture, élevage, pêche' }, { id: 'FOOD', label: 'Restauration, transformation' },
  { id: 'CRAFT', label: 'Artisanat' }, { id: 'FASHION', label: 'Couture, mode' }, { id: 'BEAUTY', label: 'Coiffure, beauté' },
  { id: 'TRANSPORT', label: 'Transport, livraison' }, { id: 'BUILDING', label: 'Bâtiment, travaux' }, { id: 'SERVICES', label: 'Services' },
  { id: 'DIGITAL', label: 'Numérique' }, { id: 'HEALTH', label: 'Santé' }, { id: 'EDUCATION', label: 'Éducation, formation' }, { id: 'OTHER', label: 'Autre' },
] as const;
export const NEEDS = [
  { id: 'FORMALIZATION', label: 'Formaliser son activité' }, { id: 'FINANCING', label: 'Trouver un financement' }, { id: 'TRAINING', label: 'Se former' },
  { id: 'ACCOUNTING', label: 'Tenir ses comptes' }, { id: 'MARKETS', label: 'Trouver des marchés' },
] as const;
export const REVENUE_BANDS = ['VERY_SMALL', 'SMALL', 'MEDIUM', 'LARGE'] as const;
export type RevenueBand = (typeof REVENUE_BANDS)[number];
/** Labels with FCFA amounts only where the FCFA is the currency; elsewhere no invented local figures. */
export function revenueBandLabel(b: RevenueBand, currency: string): string {
  const fcfa = currency === 'XOF' || currency === 'XAF';
  const labels: Record<RevenueBand, [string, string]> = {
    VERY_SMALL: ['Moins de 30 millions FCFA par an', 'Très petit'], SMALL: ['30 à 100 millions FCFA par an', 'Petit'],
    MEDIUM: ['100 à 500 millions FCFA par an', 'Moyen'], LARGE: ['Plus de 500 millions FCFA par an', 'Important'],
  };
  return labels[b][fcfa ? 0 : 1];
}
export const ABANDON_REASONS = [
  { id: 'NO_CONTACT', label: 'Entrepreneur injoignable' }, { id: 'NOT_INTERESTED', label: 'Ne souhaite plus continuer' },
  { id: 'NO_DOCUMENTS', label: 'Pièces impossibles à obtenir' }, { id: 'COST', label: 'Frais trop élevés pour lui' },
  { id: 'MOVED', label: 'A déménagé ou arrêté l’activité' }, { id: 'OTHER', label: 'Autre raison' },
] as const;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const len = (v: unknown, min: number, max: number) => str(v).length >= min && str(v).length <= max;
const ids = <T extends readonly { id: string }[]>(list: T) => list.map(x => x.id) as string[];

export type CensusIdentity = { firstName?: unknown; lastName?: unknown; usualName?: unknown; phone?: unknown; regionLabel?: unknown; city?: unknown; commune?: unknown; district?: unknown; location?: unknown; language?: unknown; channel?: unknown };
export type CensusActivity = { trade?: unknown; sector?: unknown; startedOn?: unknown; existing?: unknown; workers?: unknown; partners?: unknown; revenueBand?: unknown; hasRccm?: unknown; hasDfe?: unknown; otherProof?: unknown; needsLicense?: unknown; need?: unknown };
export type CensusConsent = { infoGiven?: unknown; mandate?: unknown; mandateReference?: unknown };
export type CensusInput = CensusIdentity & CensusActivity & CensusConsent;

/** First error of screen 1 (Identifier), or ''. */
export function identityError(v: CensusIdentity): string {
  const named = (len(v.firstName, 1, 60) && len(v.lastName, 1, 60)) || len(v.usualName, 2, 120);
  if (!named) return 'Écris le prénom et le nom, ou le nom sous lequel l’entrepreneur est connu.';
  if (str(v.firstName).length > 60 || str(v.lastName).length > 60) return 'Le prénom et le nom font 60 caractères au plus.';
  if (str(v.phone) && !isPhoneNumber(v.phone)) return 'Le numéro de téléphone n’est pas valide. Laisse vide s’il n’en a pas.';
  if (!len(v.city, 2, 120)) return 'Écris la ville.';
  if (!len(v.commune, 2, 120)) return 'Écris la commune.';
  for (const k of ['regionLabel', 'district'] as const) if (str(v[k]).length > 120) return 'Une information du lieu est trop longue.';
  if (str(v.location).length > 200) return 'La localisation est trop longue (200 caractères maximum).';
  if (!len(v.language, 2, 40)) return 'Choisis la langue préférée de l’entrepreneur.';
  if (!ids(CHANNELS).includes(String(v.channel))) return 'Choisis comment l’entrepreneur est arrivé.';
  return '';
}

/** First error of screen 2 (Comprendre l'activité), or ''. `today` = YYYY-MM-DD. */
export function activityError(v: CensusActivity, today: string): string {
  if (!len(v.trade, 2, 400)) return 'Écris le métier ou l’activité principale.';
  if (!ids(SECTORS).includes(String(v.sector))) return 'Choisis le secteur.';
  const started = str(v.startedOn);
  if (started && (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(started) || started > today.slice(0, started.length) || started < '1940')) return 'Écris l’année (et le mois si tu le sais) du début, sans date future.';
  if (typeof v.existing !== 'boolean') return 'Dis si l’activité existe déjà ou si c’est un projet.';
  if (!Number.isInteger(v.workers) || (v.workers as number) < 0 || (v.workers as number) > 10_000) return 'Écris le nombre de personnes qui travaillent dans l’activité.';
  if (v.partners !== 'ALONE' && v.partners !== 'SEVERAL') return 'Dis si l’entrepreneur est seul ou avec des associés.';
  if (v.revenueBand !== undefined && v.revenueBand !== null && v.revenueBand !== '' && !(REVENUE_BANDS as readonly string[]).includes(String(v.revenueBand))) return 'Fourchette de chiffre d’affaires inconnue.';
  for (const k of ['hasRccm', 'hasDfe', 'needsLicense'] as const) if (typeof v[k] !== 'boolean') return 'Réponds par oui ou non à chaque question.';
  if (str(v.otherProof).length > 120) return 'Le justificatif est trop long (120 caractères maximum).';
  if (!ids(NEEDS).includes(String(v.need))) return 'Choisis le besoin principal.';
  return '';
}

/** First error of screen 3 (Consentement), or ''. The information notice is required; the mandate can come later. */
export function consentError(v: CensusConsent): string {
  if (v.infoGiven !== true) return 'Confirme que tu as expliqué à l’entrepreneur pourquoi ses informations sont notées et à quoi elles servent.';
  if (v.mandate !== undefined && typeof v.mandate !== 'boolean') return 'Réponds pour le mandat.';
  if (str(v.mandateReference).length > 60) return 'Le numéro du mandat est trop long (60 caractères maximum).';
  return '';
}
export const censusError = (v: CensusInput, today: string) => identityError(v) || activityError(v, today) || consentError(v);

// ---------- Orientation (5 situations) ----------
export type Situation = 'PROJECT' | 'INFORMAL' | 'ENTREPRENANT' | 'REGISTERED' | 'LICENSED';
export const SITUATIONS: { id: Situation; label: string; path: string }[] = [
  { id: 'PROJECT', label: 'Projet pas encore lancé', path: 'Préparation et accompagnement' },
  { id: 'INFORMAL', label: 'Activité informelle qui existe', path: 'Diagnostic puis formalisation adaptée' },
  { id: 'ENTREPRENANT', label: 'Peut-être entreprenant', path: 'Vérifier les critères et suivre la procédure compétente' },
  { id: 'REGISTERED', label: 'Entreprise déjà immatriculée', path: 'Vérifier et rattacher à « Gérer »' },
  { id: 'LICENSED', label: 'Activité qui demande un agrément', path: 'Alerte et orientation vers l’autorité compétente' },
];
export type OrientationPath = 'PREPARE' | 'FORMALIZE' | 'ENTREPRENANT' | 'LINK_EXISTING' | 'AUTHORITY';
export const PATH_LABELS: Record<OrientationPath, string> = {
  PREPARE: 'Préparer le projet et l’accompagner', FORMALIZE: 'Créer l’entreprise au guichet', ENTREPRENANT: 'Statut d’entreprenant (procédure officielle)',
  LINK_EXISTING: 'Rattacher l’entreprise existante', AUTHORITY: 'Orienter vers l’autorité qui donne l’agrément',
};
export const PATHS_FOR: Record<Situation, OrientationPath[]> = {
  PROJECT: ['PREPARE', 'FORMALIZE'], INFORMAL: ['FORMALIZE', 'PREPARE'], ENTREPRENANT: ['ENTREPRENANT', 'FORMALIZE'],
  REGISTERED: ['LINK_EXISTING'], LICENSED: ['AUTHORITY', 'FORMALIZE', 'PREPARE'],
};
/** Trades that usually need a licence or approval besides company creation (alert only, never a decision). */
const REGULATED = /pharm|médic|medic|clinique|santé|sante|infirm|laborat|transport de personnes|taxi|gbaka|woro|école|ecole|crèche|creche|enseignement|sécurité|securite|gardiennage|banque|microfinance|assurance|transfert d.argent|change|mine|or |orpaill|carrière|carriere|armes|explosif|gaz|carburant|station.service|pêche industrielle|immobilier|agence de voyage|alcool|tabac/i;
export const regulatedTrade = (trade: unknown, sector: unknown) => sector === 'HEALTH' || REGULATED.test(` ${str(trade)} `);

/** Deterministic proposal from the answers only (same answers, same proposal). */
export function proposeSituation(v: CensusActivity, ohada: boolean): Situation {
  if (v.hasRccm === true) return 'REGISTERED';
  if (v.needsLicense === true || regulatedTrade(v.trade, v.sector)) return 'LICENSED';
  if (v.existing !== true) return 'PROJECT';
  const small = v.revenueBand === undefined || v.revenueBand === null || v.revenueBand === '' || v.revenueBand === 'VERY_SMALL';
  if (ohada && v.partners === 'ALONE' && Number(v.workers) <= 5 && small) return 'ENTREPRENANT';
  return 'INFORMAL';
}

export type FormAdvice = { form: (typeof DESK_LEGAL_FORMS)[number]; label: string; why: string };
const WHY: Record<(typeof DESK_LEGAL_FORMS)[number], string> = {
  EI: 'La plus simple, sans capital ; les biens personnels ne sont pas séparés de ceux de l’entreprise.',
  SARLU: 'Une seule personne ; elle risque seulement ce qu’elle apporte. Souvent choisie au guichet.',
  SASU: 'Une seule personne, des règles plus souples ; utile pour grandir ou accueillir des associés plus tard.',
  SARL: 'Plusieurs associés, avec un cadre clair et connu de tous.',
  SAS: 'Plusieurs associés, avec des règles libres écrites dans les statuts.',
};
/** Recommended forms, in order, from the answers. The agent chooses; nothing is chosen for them. */
export function recommendedForms(v: CensusActivity, country?: string): FormAdvice[] {
  // Hors OHADA : la forme de société du pays remplace SARLU / SAS / SASU (Olivier, 20 nov. 2026).
  const national = nationalFormOptions(country);
  if (national) return national.map(o => ({ form: o.code as FormAdvice['form'], label: o.label, why: o.code === 'EI' ? WHY.EI : 'La forme de société prévue par le droit du pays.' }));
  const several = v.partners === 'SEVERAL';
  const bigger = v.revenueBand === 'MEDIUM' || v.revenueBand === 'LARGE' || Number(v.workers) > 10;
  const order: (typeof DESK_LEGAL_FORMS)[number][] = several ? ['SARL', 'SAS'] : bigger ? ['SARLU', 'SASU', 'EI'] : ['SARLU', 'EI', 'SASU'];
  return order.map(form => ({ form, label: DESK_FORM_LABELS[form], why: WHY[form] }));
}

export type Orientation = { situation: Situation; label: string; path: string; paths: OrientationPath[]; steps: string[]; forms: FormAdvice[]; documents: string[]; delay: string; cost: string; alerts: string[] };
/** What the agent explains for a situation. No amount is invented: official fees depend on the administration. */
export function orientationFor(situation: Situation, v: CensusActivity, country: { code: string; ohada: boolean; authority: string }): Orientation {
  const s = SITUATIONS.find(x => x.id === situation)!;
  const alerts: string[] = [];
  if (!country.ohada) alerts.push('Pays hors OHADA : la forme de l’entreprise est à confirmer selon le droit national.');
  if (regulatedTrade(v.trade, v.sector) || v.needsLicense === true) alerts.push('Cette activité demande sans doute une autorisation ou un agrément en plus de la création. Oriente l’entrepreneur vers l’autorité compétente.');
  if (v.hasDfe === true && v.hasRccm !== true) alerts.push('L’entrepreneur a déjà un numéro fiscal : note-le dans le dossier, il ne remplace pas l’immatriculation.');
  const steps: Record<Situation, string[]> = {
    PROJECT: ['Préciser l’idée, le lieu et les besoins', 'Choisir le bon moment pour créer', 'Ouvrir le dossier de création quand l’entrepreneur est prêt'],
    INFORMAL: ['Confirmer la situation de l’activité', 'Choisir la forme de l’entreprise', 'Ouvrir le dossier, prendre la pièce d’identité, faire signer les actes', `Dépôt auprès de ${country.authority}`],
    ENTREPRENANT: country.code === 'CI'
      ? ['Vérifier les critères avec l’entrepreneur', 'Il fait sa déclaration sur le site officiel e-Entreprenant', 'Ou bien choisir une société si l’entrepreneur le préfère']
      : ['Vérifier les critères avec l’entrepreneur', 'Déclaration d’entreprenant auprès du registre du commerce du pays', 'Ou bien choisir une société si l’entrepreneur le préfère'],
    REGISTERED: ['Vérifier le numéro d’immatriculation', 'L’entrepreneur rattache lui-même son entreprise depuis son compte, dans « Gérer »'],
    LICENSED: ['Identifier l’autorité qui donne l’agrément', 'Préparer la création en parallèle si l’entrepreneur le souhaite'],
  };
  return {
    situation, label: s.label, path: s.path, paths: PATHS_FOR[situation], steps: steps[situation],
    forms: situation === 'REGISTERED' ? [] : recommendedForms(v, country.code),
    documents: situation === 'REGISTERED' ? ['Le certificat d’immatriculation'] : ['La carte d’identité ou le passeport de l’entrepreneur', 'Le bail ou un justificatif du lieu d’activité'],
    delay: 'Dossier prêt en 1 heure si tout est fourni, 12 heures s’il manque des papiers administratifs, 24 à 72 heures (indicatif) s’il manque des papiers personnels et administratifs ; ensuite, selon l’administration.',
    cost: 'Frais du guichet selon la convention ; frais officiels selon le barème de l’administration.',
    alerts,
  };
}

/** First error of the orientation choice, or ''. */
export function orientationError(situation: Situation, path: unknown, form: unknown, country?: string): string {
  if (!PATHS_FOR[situation].includes(path as OrientationPath)) return 'Choisis un parcours proposé pour cette situation.';
  if (path === 'FORMALIZE' && !(DESK_LEGAL_FORMS as readonly string[]).includes(String(form))) return 'Choisis la forme de l’entreprise.';
  if (path === 'FORMALIZE' && !formAllowed(String(form), country)) return FORM_NOT_IN_COUNTRY;
  return '';
}

// ---------- Doublons ----------
export const phoneKey = (p: unknown): string | null => { const d = str(p).replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : null; };
export const textKey = (s: unknown) => str(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const nameKey = (v: { firstName?: unknown; lastName?: unknown; usualName?: unknown }) =>
  textKey(`${str(v.firstName)} ${str(v.lastName)} ${str(v.usualName)}`).split(' ').filter(Boolean).sort().join(' ');
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = row[j]!; row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return row[b.length]!;
}
export type DupKeys = { phoneKey: string | null; nameKey: string; communeKey: string };
/** Why two census rows look like the same person (never merged automatically). */
export function duplicateReasons(a: DupKeys, b: DupKeys): ('PHONE' | 'NAME')[] {
  const out: ('PHONE' | 'NAME')[] = [];
  if (a.phoneKey && a.phoneKey === b.phoneKey) out.push('PHONE');
  if (a.communeKey && a.communeKey === b.communeKey && a.nameKey && b.nameKey && (a.nameKey === b.nameKey || (a.nameKey.length >= 6 && distance(a.nameKey, b.nameKey) <= 2))) out.push('NAME');
  return out;
}
