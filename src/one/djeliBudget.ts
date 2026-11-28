// Plafond mensuel de Djeli (IA écrite et vocale) : alerte seulement, ne bloque jamais (décision d'Olivier, 28 nov. 2026).
export const DJELI_MONTHLY_CAP_USD = 350;
export type BudgetLevel = 'OK' | 'ALERT_80' | 'ALERT_100' | 'UNKNOWN';
export interface TokenRates { inputPerMillion: number; outputPerMillion: number }

/** Coût estimé du mois ; null tant que les tarifs réels n'ont pas été renseignés (aucun prix inventé). */
export function estimateSpendUsd(tokens: { input: number; output: number }, rates: TokenRates | null): number | null {
  if (!rates || !(rates.inputPerMillion >= 0) || !(rates.outputPerMillion >= 0)) return null;
  return Math.round(((tokens.input * rates.inputPerMillion + tokens.output * rates.outputPerMillion) / 1_000_000) * 100) / 100;
}

export function budgetLevel(spentUsd: number | null, capUsd = DJELI_MONTHLY_CAP_USD): BudgetLevel {
  if (spentUsd === null || !(capUsd > 0)) return 'UNKNOWN';
  if (spentUsd >= capUsd) return 'ALERT_100';
  if (spentUsd >= capUsd * 0.8) return 'ALERT_80';
  return 'OK';
}
