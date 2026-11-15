// Revue de contrat par Djeli : signalement indicatif, jamais un avis juridique ni un verdict de validité.
export const REVIEW_VERSION = 'DJELI-REVUE-2026-1';
export type Severity = 'ELEVE' | 'MOYEN' | 'FAIBLE';
export interface Finding { severity: Severity; clause: string; issue: string; suggestion: string }
export interface ContractReview { version: string; summary: string; contractType: string; findings: Finding[]; missing: string[]; questions: string[]; disclaimer: string }
export const REVIEW_DISCLAIMER = 'Analyse automatique indicative : elle ne constitue ni un avis juridique ni une validation du contrat. Fais relire par un avocat, un notaire ou un conseiller juridique agréé avant de signer.';
// Formulations de verdict interdites : Djeli signale, il ne certifie pas.
const VERDICT = /\b(conforme|valide|valable|sans risque|aucun risque|vous pouvez signer|tu peux signer|légalement correct)\b/i;

const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\x00-\x1f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
/** Champ visible fourni par le modèle : vidé s'il contient un verdict. */
const safeText = (v: unknown, max: number) => { const s = str(v, max); return VERDICT.test(s) ? '' : s; };
const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v : []).map(x => str(x, max)).filter(x => x && !VERDICT.test(x)).slice(0, n);
const RANK: Record<Severity, number> = { ELEVE: 0, MOYEN: 1, FAIBLE: 2 };

export function normalizeReview(raw: unknown): ContractReview {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const findings = (Array.isArray(o['findings']) ? o['findings'] : []).map(f => {
    const x = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
    const sev = String(x['severity'] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    return { severity: (['ELEVE', 'MOYEN', 'FAIBLE'].includes(sev) ? sev : 'MOYEN') as Severity, clause: safeText(x['clause'], 120), issue: str(x['issue'], 500), suggestion: safeText(x['suggestion'], 500) };
  }).filter(f => f.issue && !VERDICT.test(f.issue)).sort((a, b) => RANK[a.severity] - RANK[b.severity]).slice(0, 15);
  const summary = str(o['summary'], 600);
  return { version: REVIEW_VERSION, summary: VERDICT.test(summary) ? '' : summary, contractType: safeText(o['contractType'], 160), findings, missing: list(o['missing'], 10, 200), questions: list(o['questions'], 8, 250), disclaimer: REVIEW_DISCLAIMER };
}
