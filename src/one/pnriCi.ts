/** Parcours « Transition vers le secteur formel » (CDC-SANKOFA-PNRI-CI-2027) — Côte d'Ivoire uniquement. */
export const PNRI_COUNTRY = 'CI';
export const isPnriCountry = (code?: string | null) => code === PNRI_COUNTRY;

export const PNRI_STEPS = [
  ['Enregistrer mon activité', 'Je dis ce que je fais'],
  ['Comprendre ma situation', 'Diagnostic gratuit'],
  ['Connaître mes avantages', 'Ce que je gagne à être en règle'],
  ['Formaliser mon activité', 'Mes papiers et démarches'],
  ['Protéger ma famille', 'CMU et RSTI'],
  ['Mieux gérer mon argent', 'Recettes, dépenses, épargne'],
  ['Me former', 'Formations simples'],
  ['Obtenir un financement', 'Mon dossier pour la banque'],
  ['Développer mon entreprise', 'Clients et marchés'],
] as const;

/** ITF — indice interne expérimental (0-100). Jamais une preuve officielle, une note de crédit ni un motif d'exclusion. */
export const ITF_WEIGHTS = {
  identification: 10, formalisation: 25, gestion: 15, fiscal: 15, social: 15, formation: 10, financement: 10,
} as const;
export type ItfPart = keyof typeof ITF_WEIGHTS;

/** progress: share 0..1 per part (values outside are clamped). Result rounded to 0.5. */
export function computeItf(progress: Partial<Record<ItfPart, number>>): number {
  let total = 0;
  for (const k of Object.keys(ITF_WEIGHTS) as ItfPart[]) {
    const v = Math.min(1, Math.max(0, Number(progress[k] ?? 0) || 0));
    total += ITF_WEIGHTS[k] * v;
  }
  return Math.round(total * 2) / 2;
}

/** PNRI-027/028/030 — excédent de trésorerie du jour (jamais présenté comme bénéfice comptable). */
export function dailySurplus(cashIn: number, cashOut: number): number {
  const v = (x: number) => Math.max(0, Math.round(Number(x) || 0));
  return v(cashIn) - v(cashOut);
}

/** 1 − (1 + r)^−n, sans arrondi à zéro pour un taux minuscule. */
const discount = (r: number, n: number) => -Math.expm1(-n * Math.log1p(r));

/** PNRI-078/079 — mensualité constante (taux annuel saisi par l'utilisateur, en %). */
export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
  const P = Math.max(0, Number(principal) || 0), n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualRatePct) || 0) / 1200;
  return Math.round(r === 0 ? P / n : (P * r) / discount(r, n));
}

/** Montant maximal empruntable si la mensualité ne dépasse pas `share` (défaut 1/3) de l'excédent mensuel. */
export function maxLoan(monthlySurplus: number, annualRatePct: number, months: number, share = 1 / 3): number {
  const m = Math.max(0, Number(monthlySurplus) || 0) * share, n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualRatePct) || 0) / 1200;
  return Math.floor(r === 0 ? m * n : (m * discount(r, n)) / r);
}

/**
 * PNRI-057/058 — RSTI (CNPS) : barème au 1er janvier 2025.
 * Sources : ordonnance 2019-636, décret 2020-308, arrêté 2020-065/MEPS du 16 juillet 2020 (revenus planchers),
 * fiche CNPS RSTI, CLEISS 2025. 12 % (9 % retraite + 3 % autres risques) jusqu'à 180 000 FCFA de revenu ;
 * au-delà, retraite complémentaire 9 % sur la part dépassant 180 000. Ivoiriens à l'étranger : 9 % (13 500 sur 150 000).
 * CMU : 1 000 FCFA par mois et par personne. Estimation seulement : la CNPS fixe le montant dû.
 */
export const RSTI_SOURCE = 'barème officiel CNPS (cnps.ci, page Indépendant : base 12 %, de 3 600 à 21 600 FCFA par mois ; complémentaire 9 % au-delà de 180 000 FCFA)';
export const RSTI_BASE_CEILING = 180_000;
export const RSTI_CATEGORIES = {
  commercant: ['Commerçants', 30_000], sportif: ['Sportifs', 30_000], artisan: ['Artisans', 45_000],
  artiste: ['Artistes, médias et événementiel', 45_000], agricole: ['Exploitants agricoles', 45_000],
  religieux: ['Religieux et assimilés', 50_000], minier: ['Exploitants miniers', 50_000], transporteur: ['Transporteurs', 75_000],
  consultant: ['Consultants', 100_000], liberal: ['Professions libérales et mandataires sociaux', 150_000],
  diaspora: ['Ivoiriens travaillant à l’étranger', 150_000],
} as const;
export type RstiCategory = keyof typeof RSTI_CATEGORIES;

export function rstiContribution(category: RstiCategory, declaredIncome: number) {
  const floor = RSTI_CATEGORIES[category][1];
  const income = Math.max(floor, Math.round(Number(declaredIncome) || 0));
  const rate = category === 'diaspora' ? 0.09 : 0.12;
  const base = Math.round(Math.min(income, Math.max(floor, RSTI_BASE_CEILING)) * rate);
  const complementary = Math.round(Math.max(0, income - Math.max(floor, RSTI_BASE_CEILING)) * 0.09);
  return { income, floor, base, complementary, total: base + complementary };
}

/** Source officielle IPS-CNAM (ipscnam.ci) : « Payer sa cotisation de 1 000 F par personne et par mois ». */
export const CMU_SOURCE = 'IPS-CNAM (ipscnam.ci) : 1 000 FCFA par personne et par mois';
export const CMU_MONTHLY_PER_PERSON = 1_000;
export const cmuMonthly = (persons: number) => Math.max(1, Math.round(Number(persons) || 1)) * CMU_MONTHLY_PER_PERSON;

/** PNRI-036 : coût de revient unitaire, marge unitaire et taux de marge sur le prix de vente (indicatif). */
export function unitMargin(purchase: number, otherCosts: number, quantity: number, salePrice: number) {
  const q = Math.max(1, Math.floor(quantity));
  const unitCost = Math.round((Math.max(0, purchase) + Math.max(0, otherCosts)) / q);
  const margin = Math.round(salePrice - unitCost);
  return { unitCost, margin, ratePct: salePrice > 0 ? Math.round((margin / salePrice) * 1000) / 10 : 0 };
}

/** PNRI-032 : sépare l'argent pris pour la maison de celui de l'activité (indicatif, rien n'est enregistré). */
export function splitPersonal(cashIn: number, proExpenses: number, personalWithdrawals: number) {
  const proResult = Math.round(cashIn - proExpenses);
  return { proResult, leftInBusiness: Math.round(proResult - personalWithdrawals), overdrawn: personalWithdrawals > Math.max(0, proResult) };
}

/** PNRI-033/034 : ce que les clients me doivent et ce que je dois aux fournisseurs (indicatif, rien n'est enregistré). */
export function creditPosition(caisse: number, owedToMe: number, iOwe: number) {
  return { net: Math.round(owedToMe - iOwe), afterAll: Math.round(caisse + owedToMe - iOwe), shortNow: iOwe > caisse };
}

/** PNRI-048 : caisse prévue mois par mois avec les entrées et sorties habituelles ; premier mois négatif signalé. */
export function cashForecast(cash: number, monthlyIn: number, monthlyOut: number, months = 3) {
  const list = Array.from({ length: months }, (_, i) => Math.round(cash + (i + 1) * (monthlyIn - monthlyOut)));
  const firstShort = list.findIndex(v => v < 0);
  return { list, firstShortMonth: firstShort < 0 ? null : firstShort + 1 };
}

/** PNRI-035 : stock simplifié — jours restants et seuil de commande (indicatif). */
export function stockStatus(inStock: number, soldPerDay: number, deliveryDays: number) {
  const q = Math.max(0, Math.floor(Number(inStock) || 0)), d = Math.max(0, Number(soldPerDay) || 0), lead = Math.max(0, Math.floor(Number(deliveryDays) || 0));
  const daysLeft = d > 0 ? Math.floor(q / d) : null;
  const reorderAt = Math.ceil(d * lead);
  return { daysLeft, reorderAt, orderNow: d > 0 && q <= reorderAt };
}
