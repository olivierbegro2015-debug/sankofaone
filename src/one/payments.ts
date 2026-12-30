// Server-trusted price list (FCFA). Formalization fee excludes official fees (CEPICI in Côte d'Ivoire, the national desk elsewhere).
export const PAYABLE = {
  FORMALISATION: { amount: 20_000, label: 'Honoraires de formalisation Sankofa (hors frais officiels du guichet)' },
  TPE: { amount: 5_000, label: 'Abonnement SANKOFA ONE TPE — 1 mois' },
  PME: { amount: 15_000, label: 'Abonnement SANKOFA ONE PME — 1 mois' },
  // Offres 2027 (validées par Olivier le 6 déc. 2026) : l'année = 10 mois payés pour 12 mois d'accès.
  TPE_AN: { amount: 50_000, label: 'Abonnement SANKOFA ONE TPE — 1 an' },
  PME_AN: { amount: 150_000, label: 'Abonnement SANKOFA ONE PME — 1 an' },
  MODIFICATION: { amount: 20_000, label: 'Honoraires Sankofa — modification d’entreprise (hors frais du tribunal de commerce)' },
} as const;
export type PayableProduct = keyof typeof PAYABLE;

export { FORMALIZATION_FEES, formalizationFee } from './simulator';

// Contenu des abonnements mensuels (affiché sur l'accueil et dans l'espace client).
export const PLANS = [
  { id: 'TPE', name: 'TPE', amount: PAYABLE.TPE.amount, spaces: 'Espace Gérer', audience: 'Entrepreneurs individuels et très petites entreprises',
    features: ['Factures et devis conformes, numérotés automatiquement', 'Journal de caisse et suivi des recettes / dépenses', 'Calendrier fiscal automatique avec rappels d’échéances', 'Coffre-fort de documents et signature électronique', 'Djeli, l’assistant IA, dans ta langue'] },
  { id: 'PME', name: 'PME', amount: PAYABLE.PME.amount, spaces: 'Gérer · Sécuriser · Développer', audience: 'PME avec associés, salariés ou partenaires',
    features: ['Tout ce qui est inclus dans l’offre TPE', 'Contrats automatisés OHADA et droit ivoirien', 'Suivi des autorisations, licences et échéances juridiques', 'Dossiers de financement et opportunités d’affaires', 'Revue par l’équipe Legalis Africa des contrats soumis'] },
] as const;
export const SUBSCRIPTION_DAYS = 30;

// Accès aux modules selon l'abonnement : TPE = Gérer seulement, PME = Gérer, Sécuriser et Développer.
export type PlanId = 'TPE' | 'PME';
export type ModuleId = 'manage' | 'secure' | 'grow';
export const PLAN_MODULES: Record<PlanId, readonly ModuleId[]> = { TPE: ['manage'], PME: ['manage', 'secure', 'grow'] };
// Le Carnet (F13, Lot D) fait partie de Gérer : réservé aux abonnés TPE ou PME (choix d'Olivier, 16 nov. 2026).
export const KIND_MODULE: Record<string, ModuleId> = { invoices: 'manage', obligations: 'manage', journal: 'manage', travel: 'manage', carnet: 'manage', contracts: 'secure', permits: 'secure', registry: 'secure', financing: 'grow', opportunities: 'grow' };
/** Paiement d'abonnement : la période court à partir de sa confirmation (paid_at), à défaut de sa création. */
export type PayRow = { product: string; status: string; created_at: string; paid_at?: string | null; amount?: number | null };
export type PlanPeriod = { product: PlanId; start: number; end: number; annual?: boolean };
const DAY_MS = 864e5;
const confirmedAt = (p: PayRow) => new Date(p.paid_at ?? p.created_at).getTime();

// Lot E (cahier CDC-SO-RETENTION-2026.11, règles choisies par Olivier le 15 nov. 2026).
/** Paiements qui comptent pour l'abonnement : TPE, PME et le supplément de passage TPE → PME. */
export const SUBSCRIPTION_PRODUCTS = ['TPE', 'PME', 'TPE_AN', 'PME_AN', 'UPGRADE'] as const;
/** Abonnement annuel : 12 périodes de 30 jours. */
export const ANNUAL_DAYS = 12 * 30;
/** Formule et durée données par un produit payé (hors UPGRADE). */
export const productPlan = (product: string): { plan: PlanId; days: number } | null =>
  product === 'TPE' ? { plan: 'TPE', days: 30 } : product === 'PME' ? { plan: 'PME', days: 30 }
  : product === 'TPE_AN' ? { plan: 'TPE', days: ANNUAL_DAYS } : product === 'PME_AN' ? { plan: 'PME', days: ANNUAL_DAYS } : null;
/** Après la fin, l'accès reste ouvert 3 jours (grâce). */
export const GRACE_DAYS = 3;
/** Pause : 30 jours au plus sur 365 jours glissants ; les jours restants sont gelés pendant la pause. */
export const PAUSE_MAX_DAYS_PER_YEAR = 30;
/** Rappels avant et après la fin : J-7, J-3, J-1, J0 et J+3 (fin de la grâce). */
export const REMINDER_OFFSETS = [7, 3, 1, 0, -3] as const;
/** Formule « Informel Essentiel » : préparée seulement, jamais vendue sans décision écrite d'Olivier. */
/**
 * Dépôt physique en région, Côte d'Ivoire (avenant V4.2, prix validés par Olivier le 23 nov. 2026) : un seul supplément par dossier,
 * en plus des honoraires de formalisation ; déplacement en plus seulement sur avenant accepté. Vente ouverte (interrupteur regional_deposit_sales pour la couper).
 */
export const REGIONAL_PACKS = {
  P1: { label: 'Dépôt régional essentiel', supplement: 20_000, missions: 2, detail: '1 dépôt et 1 retrait' },
  P2: { label: 'Exécution régionale complète', supplement: 35_000, missions: 4, detail: 'P1 et 2 missions en plus' },
  P3: { label: 'Mission locale dédiée', supplement: 55_000, missions: 6, detail: '6 missions au plus' },
} as const;
export type RegionalPack = keyof typeof REGIONAL_PACKS;
export const REGIONAL_EXTRA_TRIP_FCFA = 7_000;
export const INFORMEL_ESSENTIEL = { amount: 3_000, active: false } as const;

/** TPE → PME : la différence de prix au prorata des jours restants de la période TPE en cours, arrondie au franc supérieur (calcul serveur). */
export function upgradeAmount(daysLeft: number): number {
  const diff = PAYABLE.PME.amount - PAYABLE.TPE.amount;
  if (!Number.isFinite(daysLeft) || daysLeft <= 0) return 0;
  return Math.min(diff, Math.ceil(diff * Math.min(daysLeft, SUBSCRIPTION_DAYS) / SUBSCRIPTION_DAYS));
}

export type SubEvent = { kind: 'PAUSE' | 'RESUME' | 'STOP' | 'RESTART'; created_at: string; days?: number | null };
export type SubOptions = {
  /** Renouvellement anticipé sans perte (interrupteur subscription_stacking). */
  stack?: boolean;
  /** Grâce après la fin (interrupteur subscription_grace) : 0 = aucune. */
  graceDays?: number;
  /** Passage TPE → PME au prorata, PME → TPE à la fin de la période PME (interrupteur subscription_plan_change). */
  planChange?: boolean;
  /** Pauses, arrêts et reprises, dans l'ordre où ils ont été demandés. */
  events?: readonly SubEvent[];
};
const options = (o: boolean | SubOptions): Required<SubOptions> => typeof o === 'boolean'
  ? { stack: o, graceDays: GRACE_DAYS, planChange: true, events: [] }
  : { stack: o.stack ?? true, graceDays: o.graceDays ?? GRACE_DAYS, planChange: o.planChange ?? true, events: o.events ?? [] };

const subPaidTimes = (rows: readonly PayRow[]) => rows.filter(p => p.status === 'PAID' && (SUBSCRIPTION_PRODUCTS as readonly string[]).includes(p.product))
  .map(confirmedAt).filter(Number.isFinite).sort((a, b) => a - b);

/** Pauses réelles : de la demande jusqu'à la reprise, la fin des jours demandés ou le prochain paiement confirmé. */
export function pauseIntervals(rows: readonly PayRow[], events: readonly SubEvent[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let open: { start: number; end: number } | null = null;
  const ordered = [...events].map(e => ({ ...e, t: Date.parse(e.created_at) })).filter(e => Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
  for (const e of ordered) {
    if (open && open.end <= e.t) { out.push(open); open = null; }
    if (e.kind === 'PAUSE' && !open && e.days && e.days > 0) open = { start: e.t, end: e.t + Math.min(e.days, PAUSE_MAX_DAYS_PER_YEAR) * DAY_MS };
    else if (e.kind === 'RESUME' && open) { out.push({ start: open.start, end: e.t }); open = null; }
  }
  if (open) out.push(open);
  const pays = subPaidTimes(rows);
  return out.map(p => { const paidDuring = pays.find(t => t > p.start && t < p.end); return paidDuring === undefined ? p : { start: p.start, end: paidDuring }; });
}

/**
 * Lot A (CDC-012, REC-05) + Lot E : les périodes sont calculées sur un « temps actif » qui s'arrête pendant les pauses.
 * - Une période payée de 30 jours commence à sa confirmation ou, si la période de la même formule court encore
 *   (grâce comprise), à sa fin : un renouvellement anticipé ne fait perdre aucun jour (stack = false : à sa confirmation).
 * - Payer pendant la grâce reprend à l'ancienne fin : les jours de grâce font partie de la nouvelle période.
 * - planChange : un TPE payé pendant un PME en cours commence après le PME (descente en fin de période) ;
 *   un supplément UPGRADE transforme en PME le reste de la période TPE en cours, à partir de sa confirmation.
 */
export function planPeriods(rows: readonly PayRow[], opts: boolean | SubOptions = true): PlanPeriod[] {
  const o = options(opts);
  const pauses = pauseIntervals(rows, o.events);
  const active = (t: number) => t - pauses.reduce((sum, p) => sum + Math.max(0, Math.min(t, p.end) - p.start), 0);
  const grace = Math.max(0, o.graceDays) * DAY_MS;
  const pays = rows.filter(p => p.status === 'PAID' && (SUBSCRIPTION_PRODUCTS as readonly string[]).includes(p.product))
    .map(p => ({ product: p.product, t: confirmedAt(p) })).filter(p => Number.isFinite(p.t)).sort((a, b) => a.t - b.t)
    .map(p => ({ product: p.product, a: active(p.t) }));
  const out: PlanPeriod[] = [];
  for (const p of pays) {
    if (p.product === 'UPGRADE') {
      if (!o.planChange) continue;
      // Seule la période TPE en cours devient PME ; des jours TPE déjà payés pour après restent TPE (descente en fin de période).
      const x = out.find(y => y.product === 'TPE' && y.start <= p.a && p.a < y.end);
      if (x) { out.push({ product: 'PME', start: p.a, end: x.end }); x.end = p.a; }
      continue;
    }
    const pp = productPlan(p.product);
    if (!pp) continue;
    const product = pp.plan;
    const DUR = pp.days * DAY_MS;
    const liveEnd = (kinds: readonly PlanId[]) => out.filter(x => kinds.includes(x.product) && x.end + grace >= p.a).reduce((m, x) => Math.max(m, x.end), -Infinity);
    let start = p.a;
    // Période en cours ou en grâce : la nouvelle commence à sa fin (pendant la grâce, à l'ancienne fin).
    if (o.stack) { const le = liveEnd(product === 'TPE' && o.planChange ? ['TPE', 'PME'] : [product]); if (Number.isFinite(le)) start = le; }
    if (product === 'PME' && o.planChange) {
      // Un PME payé passe avant les jours TPE : ceux prévus après sont décalés, ceux de la période en cours
      // reprennent après le PME (aucun jour payé perdu).
      for (const x of [...out]) {
        if (x.product !== 'TPE') continue;
        if (x.start >= start) { x.start += DUR; x.end += DUR; }
        else if (x.end > start) { out.push({ ...x, start: start + DUR, end: x.end + DUR }); x.end = start; }
      }
    }
    out.push(pp.days === ANNUAL_DAYS ? { product, start, end: start + DUR, annual: true } : { product, start, end: start + DUR });
  }
  return out.map(x => ({ ...x }));
}

export type SubscriptionState = 'ACTIVE' | 'GRACE' | 'PAUSED' | 'NONE';
export type SubscriptionStatus = {
  plan: PlanId | null; startedAt: string | null; expiresAt: string | null; daysLeft: number;
  /** Lot E */
  state: SubscriptionState; graceEndsAt: string | null; pausedUntil: string | null; pausedPlan: PlanId | null;
  pauseDaysLeft: number; stopped: boolean;
  nextPlan: { plan: PlanId; startsAt: string; expiresAt: string } | null;
  /** Fin de tous les jours payés, toutes formules enchaînées (sert aux rappels). */
  finalExpiresAt: string | null;
  /** Supplément TPE → PME au prorata, si possible maintenant. */
  upgrade: { amount: number; daysLeft: number } | null;
};

/**
 * Formule active (PME l'emporte sur TPE), début et fin de la suite de périodes en cours, jours restants.
 * GRACE : jours payés finis, accès gardé pendant la grâce. PAUSED : droits suspendus, jours gelés.
 */
export function subscriptionStatus(rows: readonly PayRow[], now = Date.now(), opts: boolean | SubOptions = true): SubscriptionStatus {
  const o = options(opts);
  const periods = planPeriods(rows, o);
  const pauses = pauseIntervals(rows, o.events);
  const pausedNow = pauses.find(p => p.start <= now && now < p.end) ?? null;
  const an = now - pauses.reduce((sum, p) => sum + Math.max(0, Math.min(now, p.end) - p.start), 0);
  // Temps actif → date réelle : pendant une pause, tout ce qui reste est repoussé jusqu'à la fin de la pause.
  const wall = (a: number) => new Date(now + (a - an) + (pausedNow ? pausedNow.end - now : 0)).toISOString();
  const grace = Math.max(0, o.graceDays) * DAY_MS;
  const year = now - 365 * DAY_MS;
  // Jours de pause pris ou réservés (pause en cours jusqu'à sa fin prévue) sur les 365 derniers jours.
  const used = pauses.filter(p => p.start >= year).reduce((sum, p) => sum + Math.ceil((p.end - p.start) / DAY_MS), 0);
  const pauseDaysLeft = Math.max(0, PAUSE_MAX_DAYS_PER_YEAR - used);
  const last = (kind: SubEvent['kind']) => o.events.filter(e => e.kind === kind).reduce((m, e) => Math.max(m, Date.parse(e.created_at) || -Infinity), -Infinity);
  const pays = subPaidTimes(rows);
  const stopped = last('STOP') > Math.max(last('RESTART'), pays[pays.length - 1] ?? -Infinity);
  const live = (product: PlanId) => periods.filter(x => x.product === product && x.start <= an && an < x.end).sort((a, b) => b.end - a.end)[0];
  let current = live('PME') ?? live('TPE');
  let state: SubscriptionState = current ? 'ACTIVE' : 'NONE';
  if (!current && grace > 0) {
    const g = periods.filter(x => x.end <= an && an < x.end + grace).sort((a, b) => b.end - a.end)[0];
    if (g) { current = g; state = 'GRACE'; }
  }
  const finalEnd = (from: number) => { let e = from, moved = true; while (moved) { moved = false; for (const x of periods) if (x.start <= e && x.end > e) { e = x.end; moved = true; } } return e; };
  const base = { pauseDaysLeft, stopped, finalExpiresAt: current ? wall(finalEnd(current.end)) : null };
  // Sans période en cours : dernière fin passée (sert au rappel J+3, à la fin de la grâce).
  if (!current) return { plan: null, startedAt: null, expiresAt: null, daysLeft: 0, state: 'NONE', graceEndsAt: null, pausedUntil: null, pausedPlan: null, nextPlan: null, upgrade: null, ...base,
    finalExpiresAt: periods.length ? wall(Math.max(...periods.map(x => x.end))) : null };
  const cur = current;
  const same = periods.filter(x => x.product === cur.product).sort((a, b) => a.start - b.start);
  let end = cur.end;
  for (const x of same) if (x.start === end) end = x.end;
  let start = cur.start;
  for (const x of [...same].reverse()) if (x.end === start) start = x.start;
  const next = periods.filter(x => x.product !== cur.product && x.start >= end).sort((a, b) => a.start - b.start)[0];
  let nextEnd = next?.end ?? 0;
  if (next) for (const x of periods.filter(y => y.product === next.product).sort((a, b) => a.start - b.start)) if (x.start === nextEnd) nextEnd = x.end;
  const daysLeft = state === 'GRACE' ? 0 : Math.ceil((end - an) / DAY_MS);
  const plan = pausedNow ? null : cur.product;
  const upgradeDays = cur.product === 'TPE' && !cur.annual && state === 'ACTIVE' && !pausedNow && o.planChange ? Math.ceil((cur.end - an) / DAY_MS) : 0;
  return {
    plan, startedAt: wall(start), expiresAt: wall(end), daysLeft,
    state: pausedNow ? 'PAUSED' : state,
    graceEndsAt: state === 'GRACE' ? wall(end + grace) : null,
    pausedUntil: pausedNow ? new Date(pausedNow.end).toISOString() : null,
    pausedPlan: pausedNow ? cur.product : null,
    nextPlan: next ? { plan: next.product, startsAt: wall(next.start), expiresAt: wall(nextEnd) } : null,
    upgrade: upgradeDays > 0 ? { amount: upgradeAmount(upgradeDays), daysLeft: upgradeDays } : null,
    ...base,
  };
}

export function activePlan(payments: readonly PayRow[], now = Date.now(), opts: boolean | SubOptions = true): PlanId | null {
  return subscriptionStatus(payments, now, opts).plan;
}

/** Rappel dû maintenant pour une fin donnée : le jalon (7, 3, 1, 0 ou -3) dont la fenêtre d'un jour contient l'instant. */
export function dueReminder(expiresAt: string | null, now = Date.now()): (typeof REMINDER_OFFSETS)[number] | null {
  if (!expiresAt) return null;
  const left = (Date.parse(expiresAt) - now) / DAY_MS;
  if (!Number.isFinite(left)) return null;
  return REMINDER_OFFSETS.find(m => left <= m && left > m - 1) ?? null;
}

export const moduleAllowed = (plan: PlanId | null, module: ModuleId) => Boolean(plan && PLAN_MODULES[plan].includes(module));
// Demander un rendez-vous avec un expert : réservé aux abonnés (TPE ou PME) ; suivre ou annuler un rendez-vous existant reste possible.
export const canBookExpert = (plan: PlanId | null) => plan === 'TPE' || plan === 'PME';
// Entreprise créée = un dossier de formalisation arrivé à « Immatriculation réalisée ».
export const companyFormed = (records: { kind: string; status: string }[]) => records.some(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED');
// Ordre imposé : 1) finir la création de l'entreprise, 2) souscrire un abonnement couvrant le module.
export function moduleAccess(formed: boolean, plan: PlanId | null, module: ModuleId): 'ok' | 'company' | 'plan' {
  if (!formed) return 'company';
  return moduleAllowed(plan, module) ? 'ok' : 'plan';
}

// Rendez-vous expert et commandes de la place de marché : frais de réservation Sankofa = 10 % des honoraires
// annoncés par l'expert (arrondi au franc supérieur). Les honoraires eux-mêmes sont réglés directement à l'expert.
export const BOOKING_FEE_RATE = 0.10;
export const bookingFee = (fee: number | null | undefined): number | null => (typeof fee === 'number' && Number.isInteger(fee) && fee > 0 ? Math.ceil(fee * BOOKING_FEE_RATE) : null);

/** Texte des rappels d'abonnement (application et e-mail) ; aucun rappel ne parle d'effacer des données. */
export function subscriptionReminderText(m: (typeof REMINDER_OFFSETS)[number], company: string, endDate: string): { title: string; body: string } {
  if (m > 0) return { title: `Ton abonnement se termine dans ${m} jour${m > 1 ? 's' : ''}`,
    body: `L’abonnement de ${company} se termine le ${endDate}. Renouvelle-le quand tu veux : les nouveaux jours s’ajoutent après cette date, tu ne perds aucun jour.` };
  if (m === 0) return { title: 'Ton abonnement se termine aujourd’hui',
    body: `L’abonnement de ${company} se termine aujourd’hui. Tu gardes l’accès encore ${GRACE_DAYS} jours. Tes données restent gardées.` };
  return { title: 'Tes modules sont en pause',
    body: `La période de grâce de ${company} est finie : les modules s’ouvriront de nouveau dès ton prochain paiement confirmé. Tes données restent gardées, rien n’est effacé.` };
}

/** Paid subscription time already elapsed before `now` (ms), summed over periods. */
const elapsedCover = (periods: readonly PlanPeriod[], now: number) => periods.reduce((s, p) => s + Math.max(0, Math.min(p.end, now) - p.start), 0);

/**
 * Parrainage (Olivier, 27 nov. 2026) : quand le premier paiement d'un filleul est remboursé, le mois offert au parrain
 * est retiré seulement s'il n'a pas encore commencé, c'est-à-dire si l'enlever ne change aucun jour déjà couru.
 */
export function referralRewardStarted(rows: readonly (PayRow & { id: string })[], rewardId: string, now = Date.now()): boolean {
  const reward = rows.find(r => r.id === rewardId);
  if (!reward || reward.status !== 'PAID') return false;
  return elapsedCover(planPeriods(rows), now) !== elapsedCover(planPeriods(rows.filter(r => r.id !== rewardId)), now);
}
