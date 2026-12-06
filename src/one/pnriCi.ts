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

/** PNRI-078/079 — mensualité constante (taux annuel saisi par l'utilisateur, en %). */
export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
  const P = Math.max(0, Number(principal) || 0), n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualRatePct) || 0) / 1200;
  return Math.round(r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n)));
}

/** Montant maximal empruntable si la mensualité ne dépasse pas `share` (défaut 1/3) de l'excédent mensuel. */
export function maxLoan(monthlySurplus: number, annualRatePct: number, months: number, share = 1 / 3): number {
  const m = Math.max(0, Number(monthlySurplus) || 0) * share, n = Math.max(1, Math.round(Number(months) || 1));
  const r = Math.max(0, Number(annualRatePct) || 0) / 1200;
  return Math.floor(r === 0 ? m * n : (m * (1 - Math.pow(1 + r, -n))) / r);
}
