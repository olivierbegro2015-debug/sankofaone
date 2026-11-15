// Server-trusted price list (FCFA). Formalization fee excludes official fees (CEPICI in Côte d'Ivoire, the national desk elsewhere).
export const PAYABLE = {
  FORMALISATION: { amount: 20_000, label: 'Honoraires de formalisation Sankofa (hors frais officiels du guichet)' },
  TPE: { amount: 5_000, label: 'Abonnement Sankofa One TPE — 1 mois' },
  PME: { amount: 15_000, label: 'Abonnement Sankofa One PME — 1 mois' },
} as const;
export type PayableProduct = keyof typeof PAYABLE;

// Contenu des abonnements mensuels (affiché sur l'accueil et dans l'espace client).
export const PLANS = [
  { id: 'TPE', name: 'TPE', amount: 5_000, spaces: 'Espace Gérer', audience: 'Entrepreneurs individuels et très petites entreprises',
    features: ['Factures et devis conformes, numérotés automatiquement', 'Journal de caisse et suivi des recettes / dépenses', 'Calendrier fiscal automatique avec rappels d’échéances', 'Coffre-fort de documents et signature électronique', 'Djeli, l’assistant IA, dans ta langue'] },
  { id: 'PME', name: 'PME', amount: 15_000, spaces: 'Gérer · Sécuriser · Développer', audience: 'PME avec associés, salariés ou partenaires',
    features: ['Tout ce qui est inclus dans l’offre TPE', 'Contrats automatisés OHADA et droit ivoirien', 'Suivi des autorisations, licences et échéances juridiques', 'Dossiers de financement et opportunités d’affaires', 'Revue par l’équipe Legalis Africa des contrats soumis'] },
] as const;
export const SUBSCRIPTION_DAYS = 30;

// Accès aux modules selon l'abonnement : TPE = Gérer seulement, PME = Gérer, Sécuriser et Développer.
export type PlanId = 'TPE' | 'PME';
export type ModuleId = 'manage' | 'secure' | 'grow';
export const PLAN_MODULES: Record<PlanId, readonly ModuleId[]> = { TPE: ['manage'], PME: ['manage', 'secure', 'grow'] };
export const KIND_MODULE: Record<string, ModuleId> = { invoices: 'manage', obligations: 'manage', journal: 'manage', travel: 'manage', contracts: 'secure', permits: 'secure', registry: 'secure', financing: 'grow', opportunities: 'grow' };
export function activePlan(payments: { product: string; status: string; created_at: string }[], now = Date.now()): PlanId | null {
  const live = payments.filter(p => p.status === 'PAID' && (p.product === 'TPE' || p.product === 'PME') && now - new Date(p.created_at).getTime() < SUBSCRIPTION_DAYS * 864e5);
  if (live.some(p => p.product === 'PME')) return 'PME';
  return live.length ? 'TPE' : null;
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
