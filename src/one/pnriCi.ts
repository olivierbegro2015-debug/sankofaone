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
