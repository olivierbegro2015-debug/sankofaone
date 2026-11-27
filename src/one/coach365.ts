// F07 SANKOFA COACH 365 — one year of guidance after the official registration, in four quarters (installation,
// premières ventes, comptabilité, fiscalité et croissance). Browser-safe and deterministic over workspace data.
// Missions adapt to the activity sector, the tax regime and the legal form; they only open existing screens, never
// require a subscription that was not chosen, and never file, pay or sign. No procedure of one country is named
// for another: wording stays generic (« l'administration fiscale de ton pays »).
import type { DocumentItem, LedgerEntry, RecordItem, Space } from './types';
import { deadlines, receivables } from './insights';
import { officialDocumentIds } from './documentStatus';
import { hiddenKeys, type Ack } from './autopilot';
import { accountingFramework } from './accountingFramework';

export const COACH_VERSION = 'COACH365-2026-11-15';
const DAY = 86_400_000;
export const QUARTERS = [
  { n: 1, title: 'Installation', from: 0 }, { n: 2, title: 'Premières ventes', from: 91 },
  { n: 3, title: 'Comptabilité', from: 182 }, { n: 4, title: 'Fiscalité et croissance', from: 273 },
] as const;
export type Sector = 'FOOD' | 'TRADE' | 'TRANSPORT' | 'BUILD' | 'AGRI' | 'SERVICES';
export type Regime = 'REAL' | 'SIMPLE' | 'UNKNOWN';
export type CoachOwner = 'YOU' | 'ADVISOR';
export const COACH_OWNER_LABEL: Record<CoachOwner, string> = { YOU: 'À faire par toi', ADVISOR: 'Avec un conseiller habilité' };
export type Tool = 'obligations' | 'invoices' | 'permits' | 'ledger';
export type Mission = { key: string; quarter: 1 | 2 | 3 | 4; title: string; why: string; owner: CoachOwner; target: Space; tool?: Tool; auto: boolean; done: boolean };

export function sectorOf(activity: string): Sector {
  const a = activity.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/restaura|maquis|cuisin|aliment|boulang|patiss|traiteur|boisson|cantine/.test(a)) return 'FOOD';
  if (/transport|taxi|livraison|logisti|demenag/.test(a)) return 'TRANSPORT';
  if (/\bbtp\b|construct|batiment|travaux|chantier|menuiser|plomb|electricit/.test(a)) return 'BUILD';
  if (/agri|elevage|peche|plantation|cacao|anacarde|cafe|maraich|volaille/.test(a)) return 'AGRI';
  if (/commerce|vente|boutique|import|export|negoce|distribution|magasin|grossiste/.test(a)) return 'TRADE';
  return 'SERVICES';
}
export function regimeOf(regime: string | null | undefined): Regime {
  const r = String(regime ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!r.trim()) return 'UNKNOWN';
  if (/reel|normal|simplifie d'imposition|rsi|rni/.test(r)) return 'REAL';
  if (/synthet|micro|forfait|\btee\b|entreprenant|liberatoire|unique|cme/.test(r)) return 'SIMPLE';
  return 'UNKNOWN';
}
const COMPANY_FORMS = /^(SARL|SARLU|SA|SAS|SASU|SNC|SCS|GIE|SCI|SCOOPS|COOP)/i;

/** Start of the year of guidance: date of the official proof (officialDate, else when it was recorded). */
export function coachStart(records: RecordItem[]): string | null {
  const proof = records.filter(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED').sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))[0];
  if (!proof) return null;
  const d = String(proof.data['officialDate'] ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : proof.updatedAt.slice(0, 10);
}

export type CoachInput = {
  business: { activity: string; legalForm: string; country: string };
  records: RecordItem[]; documents: DocumentItem[]; journal?: LedgerEntry[];
  taxProfile?: { status: string; regime: string | null } | null;
  appointments?: { status: string }[];
};
export type CoachPlan = {
  start: string; dayOfYear: number; quarter: 1 | 2 | 3 | 4; finished: boolean; sector: Sector; regime: Regime;
  missions: Mission[];
  measures: { done: number; total: number; percent: number; appointments: number; piecesDelivered: number; unhandledAlerts: number };
};

/** The personalised year; null before the official registration (the coach never starts on a draft). */
export function coachPlan(input: CoachInput, acks: readonly Ack[] = [], now = new Date()): CoachPlan | null {
  const start = coachStart(input.records);
  if (!start) return null;
  const t0 = Date.parse(`${start}T00:00:00Z`);
  const dayOfYear = Math.max(0, Math.floor((now.getTime() - t0) / DAY));
  const quarter = (dayOfYear >= 273 ? 4 : dayOfYear >= 182 ? 3 : dayOfYear >= 91 ? 2 : 1) as 1 | 2 | 3 | 4;
  const { records, documents } = input, journal = input.journal ?? [];
  const sector = sectorOf(input.business.activity), regime = regimeOf(input.taxProfile?.regime);
  const ohada = accountingFramework(input.business.country).framework === 'SYSCOHADA';
  const has = (k: RecordItem['kind']) => records.some(r => r.kind === k);
  const dl = deadlines(records, now);
  const rec = receivables(records, now);
  const since = documents.filter(d => Date.parse(d.createdAt) >= t0).length;
  const recentCash = journal.filter(e => Date.parse(e.date) >= now.getTime() - 30 * DAY).length;
  const doneAppointments = (input.appointments ?? []).filter(a => a.status === 'DONE' || a.status === 'CONFIRMED').length;

  type Def = Omit<Mission, 'key' | 'done' | 'auto'> & { id: string; rule?: boolean };
  const defs: Def[] = [
    { id: 'papers', quarter: 1, title: 'Ranger tes papiers officiels dans ton coffre', why: 'Ils te seront demandés par ta banque, tes clients et l’administration.', owner: 'YOU', target: 'documents', rule: officialDocumentIds(records).size > 0 },
    { id: 'account', quarter: 1, title: 'Ouvrir un compte bancaire ou Mobile Money au nom de l’entreprise', why: 'Séparer l’argent de l’entreprise du tien rend ta gestion plus simple.', owner: 'YOU', target: 'manage' },
    { id: 'tax', quarter: 1, title: 'Renseigner ton profil fiscal', why: 'Ton identifiant et ton régime fixent tes échéances d’impôts.', owner: 'YOU', target: 'manage', rule: Boolean(input.taxProfile && input.taxProfile.status !== 'NOT_SET') },
    { id: 'deadlines', quarter: 1, title: 'Ajouter tes échéances', why: 'Tu seras prévenu avant chaque date.', owner: 'YOU', target: 'manage', tool: 'obligations', rule: has('obligations') },
    ...(sector === 'FOOD' ? [{ id: 'permit-food', quarter: 1 as const, title: 'Vérifier les autorisations d’hygiène de ton métier', why: 'La restauration et l’alimentation demandent souvent une autorisation de l’autorité compétente de ton pays.', owner: 'YOU' as const, target: 'secure' as Space, tool: 'permits' as const, rule: has('permits') }] : []),
    ...(sector === 'TRANSPORT' ? [{ id: 'permit-transport', quarter: 1 as const, title: 'Vérifier les autorisations de transport de ton activité', why: 'Le transport demande souvent une licence ou une carte auprès de l’autorité compétente de ton pays.', owner: 'YOU' as const, target: 'secure' as Space, tool: 'permits' as const, rule: has('permits') }] : []),
    ...(sector === 'BUILD' ? [{ id: 'permit-build', quarter: 1 as const, title: 'Vérifier tes assurances et autorisations de chantier', why: 'Les travaux exposent à des risques : vérifie ce que la loi de ton pays demande.', owner: 'YOU' as const, target: 'secure' as Space, tool: 'permits' as const, rule: has('permits') }] : []),
    { id: 'invoice', quarter: 2, title: 'Faire ta première facture', why: 'Une facture protège ta vente et prouve ton activité.', owner: 'YOU', target: 'manage', tool: 'invoices', rule: has('invoices') },
    { id: 'contract', quarter: 2, title: 'Préparer un contrat type pour tes clients', why: 'Un contrat clair évite les litiges sur le prix et les délais.', owner: 'YOU', target: 'secure', rule: has('contracts') },
    { id: 'collect', quarter: 2, title: 'Relancer tes factures impayées', why: 'L’argent qui ne rentre pas manque à ta trésorerie.', owner: 'YOU', target: 'manage', tool: 'invoices', rule: has('invoices') && rec.items.every(i => !i.overdue) },
    { id: 'advisor', quarter: 2, title: 'Faire un point avec un conseiller', why: 'Un regard extérieur aide à corriger tôt ce qui bloque.', owner: 'ADVISOR', target: 'support', rule: doneAppointments > 0 },
    { id: 'cash', quarter: 3, title: 'Noter tes entrées et sorties d’argent chaque semaine', why: 'Ta caisse à jour montre ce que tu gagnes vraiment.', owner: 'YOU', target: 'manage', tool: 'ledger', rule: recentCash >= 4 },
    { id: 'receipts', quarter: 3, title: 'Garder tes reçus et justificatifs dans ton coffre', why: 'Ils prouvent tes dépenses en cas de contrôle.', owner: 'YOU', target: 'documents', rule: since >= 5 },
    regime === 'REAL' && ohada
      ? { id: 'statements', quarter: 3, title: 'Préparer tes états financiers SYSCOHADA avec ton comptable', why: 'Au régime réel, ils sont à déposer chaque année auprès de l’administration fiscale.', owner: 'ADVISOR', target: 'support' }
      : { id: 'sales-total', quarter: 3, title: 'Garder le total de tes ventes chaque mois', why: 'Il sert à calculer ton impôt et à choisir le bon régime.', owner: 'YOU', target: 'manage', tool: 'ledger' },
    { id: 'uptodate', quarter: 4, title: 'Être à jour de toutes tes échéances', why: 'Une entreprise à jour obtient plus facilement un crédit ou un marché.', owner: 'YOU', target: 'manage', tool: 'obligations', rule: has('obligations') && !dl.some(d => d.overdue) },
    ...(ohada && COMPANY_FORMS.test(input.business.legalForm) ? [{ id: 'accounts', quarter: 4 as const, title: 'Préparer l’approbation des comptes de l’année', why: 'Les sociétés OHADA approuvent leurs comptes dans les six mois après la clôture.', owner: 'YOU' as const, target: 'secure' as Space }] : []),
    { id: 'growth', quarter: 4, title: 'Préparer ton dossier de financement', why: 'Tu sauras ce qui manque avant d’aller voir une banque.', owner: 'YOU', target: 'grow', rule: has('financing') },
  ];
  const hidden = hiddenKeys(acks.filter(a => a.action !== 'SNOOZED'), now);
  const missions: Mission[] = defs.map(({ id, rule, ...m }) => {
    const key = `COACH:${id}`, auto = rule !== undefined;
    return { ...m, key, auto, done: auto ? Boolean(rule) : hidden.has(key) };
  });
  const done = missions.filter(m => m.done).length;
  return {
    start, dayOfYear, quarter, finished: dayOfYear >= 365, sector, regime, missions,
    measures: { done, total: missions.length, percent: Math.round((done / missions.length) * 100), appointments: doneAppointments, piecesDelivered: since, unhandledAlerts: dl.filter(d => d.overdue).length },
  };
}

/** Missions with no workspace measure: only these accept « C'est fait » (checked again by the engine). */
export const COACH_MANUAL_IDS = ['account', 'statements', 'sales-total', 'accounts'] as const;
/** Missions measured from the workspace cannot be ticked by hand; manual ones accept only « fait » or « à refaire ». */
export function coachAckError(o: { key: unknown; action: unknown }): string {
  const m = typeof o.key === 'string' ? /^COACH:([a-z-]{2,30})$/.exec(o.key) : null;
  if (!m) return 'Mission inconnue.';
  if (!(COACH_MANUAL_IDS as readonly string[]).includes(m[1]!)) return 'Cette mission se coche toute seule quand c’est fait dans ton espace.';
  if (o.action !== 'DONE' && o.action !== 'REOPENED') return 'Choix inconnu.';
  return '';
}
