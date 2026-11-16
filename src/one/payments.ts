// Server-trusted price list (FCFA). Formalization fee excludes official fees (CEPICI in Côte d'Ivoire, the national desk elsewhere).
export const PAYABLE = {
  FORMALISATION: { amount: 20_000, label: 'Honoraires de formalisation Sankofa (hors frais officiels du guichet)' },
  TPE: { amount: 5_000, label: 'Abonnement Sankofa One TPE — 1 mois' },
  PME: { amount: 15_000, label: 'Abonnement Sankofa One PME — 1 mois' },
  MODIFICATION: { amount: 20_000, label: 'Honoraires Sankofa — modification d’entreprise (hors frais du tribunal de commerce)' },
} as const;
export type PayableProduct = keyof typeof PAYABLE;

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
export type PayRow = { product: string; status: string; created_at: string; paid_at?: string | null };
export type PlanPeriod = { product: PlanId; start: number; end: number };
const DAY_MS = 864e5;
const confirmedAt = (p: PayRow) => new Date(p.paid_at ?? p.created_at).getTime();

/**
 * Lot A (CDC-012, REC-05) : pour chaque formule, une période payée de 30 jours commence à sa confirmation ou,
 * si la période précédente court encore, à la fin de celle-ci : un renouvellement anticipé ne fait perdre aucun jour.
 * stack = false (interrupteur « subscription_stacking » coupé) : chaque période commence à sa confirmation.
 */
export function planPeriods(rows: readonly PayRow[], stack = true): PlanPeriod[] {
  const out: PlanPeriod[] = [];
  for (const product of ['TPE', 'PME'] as const) {
    const times = rows.filter(p => p.status === 'PAID' && p.product === product).map(confirmedAt).filter(Number.isFinite).sort((a, b) => a - b);
    let previousEnd = -Infinity;
    for (const t of times) {
      const start = stack ? Math.max(t, previousEnd) : t;
      const end = start + SUBSCRIPTION_DAYS * DAY_MS;
      out.push({ product, start, end });
      previousEnd = Math.max(previousEnd, end);
    }
  }
  return out;
}

export type SubscriptionStatus = { plan: PlanId | null; startedAt: string | null; expiresAt: string | null; daysLeft: number };

/** Formule active (PME l'emporte sur TPE), début et fin de la suite de périodes en cours, jours restants. */
export function subscriptionStatus(rows: readonly PayRow[], now = Date.now(), stack = true): SubscriptionStatus {
  const periods = planPeriods(rows, stack);
  const live = (product: PlanId) => periods.filter(x => x.product === product && x.start <= now && now < x.end).sort((a, b) => b.end - a.end)[0];
  const current = live('PME') ?? live('TPE');
  if (!current) return { plan: null, startedAt: null, expiresAt: null, daysLeft: 0 };
  const same = periods.filter(x => x.product === current.product);
  let end = current.end;
  for (const x of same) if (x.start === end) end = x.end;
  let start = current.start;
  for (const x of [...same].reverse()) if (x.end === start) start = x.start;
  return { plan: current.product, startedAt: new Date(start).toISOString(), expiresAt: new Date(end).toISOString(), daysLeft: Math.ceil((end - now) / DAY_MS) };
}

export function activePlan(payments: readonly PayRow[], now = Date.now(), stack = true): PlanId | null {
  return subscriptionStatus(payments, now, stack).plan;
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
