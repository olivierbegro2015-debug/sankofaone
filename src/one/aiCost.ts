// Coût de l'IA par utilisateur et par fonctionnalité (back-office). Browser-safe, déterministe.
// Le coût est estimé à partir des jetons tracés dans ai_interactions et des tarifs saisis par l'administrateur :
// aucun tarif inventé (coût null tant qu'ils manquent). Les plafonds signalent un dépassement (alerte).
import { estimateSpendUsd, type TokenRates } from './djeliBudget';

export type CostRow = { user_id: string | null; feature: string | null; input_tokens: number | null; output_tokens: number | null };
export type CostLine = { key: string; calls: number; input: number; output: number; costUsd: number | null; capUsd: number | null; level: 'OK' | 'ALERT_80' | 'ALERT_100' | 'NO_CAP' | 'UNKNOWN' };
export type CostSettings = { rates: TokenRates | null; userCapUsd: number | null; featureCaps: Record<string, number> };

export function capLevel(cost: number | null, cap: number | null): CostLine['level'] {
  if (cap === null || !(cap > 0)) return 'NO_CAP';
  if (cost === null) return 'UNKNOWN';
  return cost >= cap ? 'ALERT_100' : cost >= cap * 0.8 ? 'ALERT_80' : 'OK';
}

function group(rows: CostRow[], by: (r: CostRow) => string, rates: TokenRates | null, cap: (k: string) => number | null): CostLine[] {
  const m = new Map<string, { calls: number; input: number; output: number }>();
  for (const r of rows) {
    const k = by(r); const g = m.get(k) ?? { calls: 0, input: 0, output: 0 };
    g.calls++; g.input += Number(r.input_tokens) || 0; g.output += Number(r.output_tokens) || 0; m.set(k, g);
  }
  return [...m].map(([key, g]) => { const costUsd = estimateSpendUsd(g, rates); const c = cap(key); return { key, ...g, costUsd, capUsd: c, level: capLevel(costUsd, c) }; })
    .sort((a, b) => (b.costUsd ?? 0) - (a.costUsd ?? 0) || (b.input + b.output) - (a.input + a.output));
}

/** Synthèse du mois : par fonctionnalité, par utilisateur (anonyme regroupé), et total. */
export function aiCostReport(rows: CostRow[], s: CostSettings) {
  const byFeature = group(rows, r => r.feature || 'autre', s.rates, k => s.featureCaps[k] ?? null);
  const byUser = group(rows.filter(r => r.user_id), r => r.user_id!, s.rates, () => s.userCapUsd);
  const total = rows.reduce((a, r) => ({ input: a.input + (Number(r.input_tokens) || 0), output: a.output + (Number(r.output_tokens) || 0) }), { input: 0, output: 0 });
  return { byFeature, byUser, total: { calls: rows.length, ...total, costUsd: estimateSpendUsd(total, s.rates) }, alerts: [...byFeature, ...byUser].filter(l => l.level === 'ALERT_80' || l.level === 'ALERT_100').length };
}

/** Valide un montant saisi (USD, 0 à max) ; null = champ vide (non réglé), undefined = invalide. */
export function parseUsd(v: unknown, max = 100000): number | null | undefined {
  if (v === null || v === '' || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 10000) / 10000 : undefined;
}
