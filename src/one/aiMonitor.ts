// CDC-SKO-2026-02 · IA-1/IA-6 — Indicateurs de l'assistant calculés sur la trace minimisée ai_interactions. Browser-safe.
import { percentile } from './dossierDocuments';

export interface AiTraceRow { created_at: string; intent: string; outcome: string; refusal: string | null; source_ids: string[] | null; uncertainty: boolean; redactions: number; duration_ms: number | null; input_tokens: number | null; output_tokens: number | null; prompt_version: string; model: string | null }
const SOURCED = new Set(['CREATION', 'LEGAL', 'TAX', 'ACCOUNTING', 'PRICING']);

export function aiStats(rows: AiTraceRow[]) {
  const count = (f: (r: AiTraceRow) => boolean) => rows.filter(f).length;
  const tally = (key: (r: AiTraceRow) => string | null) => Object.fromEntries(Object.entries(rows.reduce<Record<string, number>>((a, r) => { const k = key(r); if (k) a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]));
  const answered = rows.filter(r => r.outcome === 'ANSWERED');
  const sourcedAnswers = answered.filter(r => SOURCED.has(r.intent));
  const covered = sourcedAnswers.filter(r => (r.source_ids ?? []).length > 0 || r.uncertainty).length;
  const durations = answered.map(r => r.duration_ms).filter((d): d is number => typeof d === 'number');
  return {
    total: rows.length,
    outcomes: tally(r => r.outcome),
    refusals: tally(r => r.refusal),
    intents: tally(r => r.intent),
    /** Part des réponses juridiques / fiscales / tarifaires avec source ou incertitude affichée (objectif CDC : 100 %). */
    sourceCoverage: sourcedAnswers.length ? Math.round((covered / sourcedAnswers.length) * 1000) / 10 : null,
    uncertain: count(r => r.outcome === 'ANSWERED' && r.uncertainty),
    redactions: rows.reduce((t, r) => t + (r.redactions || 0), 0),
    p50Ms: percentile(durations, 50), p95Ms: percentile(durations, 95),
    tokens: { input: rows.reduce((t, r) => t + (r.input_tokens ?? 0), 0), output: rows.reduce((t, r) => t + (r.output_tokens ?? 0), 0) },
    versions: tally(r => `${r.model ?? '—'} · ${r.prompt_version}`),
  };
}
