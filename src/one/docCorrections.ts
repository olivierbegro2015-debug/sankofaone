// CDC-SKO-2026-02 · IA-2 — Correction assistée des projets Word : règles déterministes + propositions IA filtrées,
// décision humaine nominative par proposition, application seulement des propositions acceptées. Browser-safe.
// L'IA ne valide, ne certifie et ne dépose jamais rien ; une proposition n'écrase jamais la version d'origine.

export const PRECHECK_RULES_VERSION = 'DOC-PRECHECK-2026-11-13';
export type Severity = 'CRITIQUE' | 'MAJEURE' | 'MINEURE';
export type Origin = 'RULE' | 'AI';
export type Basis = 'DOSSIER' | 'COHERENCE' | 'FORME' | 'A_COMPLETER' | 'INTERDIT';
export type Owner = 'JURISTE' | 'CLIENT';
export type Decision = 'ACCEPTED' | 'REJECTED' | 'ASK_CLIENT';
export const SEVERITY_LABELS: Record<Severity, string> = { CRITIQUE: 'Critique', MAJEURE: 'Majeure', MINEURE: 'Mineure' };
export const BASIS_LABELS: Record<Basis, string> = { DOSSIER: 'Écart avec le dossier confirmé', COHERENCE: 'Incohérence interne', FORME: 'Forme et rédaction', A_COMPLETER: 'Information à compléter', INTERDIT: 'Mention interdite dans un projet' };
export const DECISION_LABELS: Record<Decision, string> = { ACCEPTED: 'Acceptée', REJECTED: 'Écartée', ASK_CLIENT: 'Demandée au client' };
export const MAX_ITEMS = 25;

export interface CorrectionItem {
  n: number; origin: Origin; severity: Severity; basis: Basis; owner: Owner;
  /** Index du paragraphe du Word concerné, ou null pour une remarque sur tout le document. */
  paragraph: number | null;
  issue: string;
  /** Extrait exact du texte actuel (vérifié présent dans le paragraphe). */
  excerpt: string;
  /** Texte de remplacement proposé ; null = rien à remplacer automatiquement (à compléter ou à décider). */
  proposal: string | null;
}
export interface DecisionRow { item_n: number; decision: Decision; comment: string; decided_by_name: string; created_at: string }

/** Valeurs confirmées du dossier : seules sources autorisées pour une valeur nouvelle dans une proposition. */
export interface DocFacts { denomination: string; legalForm: string; manager: string; address: string; city: string; capital: number | null; activity: string }
export function docFacts(business: { name?: string; legalForm?: string; city?: string }, data: Record<string, unknown>): DocFacts {
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const cap = Number(String(data['capital'] ?? '').replace(/\s/g, ''));
  return { denomination: s(data['companyName']) || s(business.name), legalForm: s(data['legalForm']) || s(business.legalForm), manager: s(data['manager']), address: s(data['address']), city: s(business.city), capital: Number.isFinite(cap) && cap > 0 ? cap : null, activity: s(data['activity']) };
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').toLowerCase();
const digitsOf = (s: string) => (s.match(/\d[\d \u00a0\u202f.]*\d|\d/g) ?? []).map(x => x.replace(/[^\d]/g, '')).filter(x => x.length >= 2);
/** Numéros d'immatriculation, contribuables ou d'identification : jamais dans un projet préparé par Sankofa. */
export const OFFICIAL_IN_TEXT = /\b(?:CI|SN|BF|ML|NE|TG|BJ|CM|GA|CG|TD|CF|GN|GQ|KM|CD|GW)-[A-Z]{2,4}-\d{2,4}-[A-Z]-\d{2,7}\b|\b(?:RCCM|DFE|IDU|NCC)\s*(?:n[°o]\.?|num[ée]ro|:)?\s*[:#]?\s*(?=[A-Z\-/]*\d)[A-Z0-9][A-Z0-9\-/]{4,}[A-Z0-9]/i;
const PLACEHOLDER = /_{4,}|\[\s*(?:a|à) compl[ée]ter\s*\]|\bXXX+\b|\{\{[^}]*\}\}|<\s*(?:nom|montant|date|adresse)\s*>/i;
const VERDICT = /(juridiquement valid|valid[ée] juridiquement|certifi[ée]|conforme (?:a|à) la loi|peut [eê]tre sign[ée]|pr[eê]t (?:a|à) (?:la )?signature|approuv[ée] par)/i;
const fmtAmount = (n: number) => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');

/** Contrôles déterministes, rejouables à l'identique : ils précèdent toujours les propositions de l'IA. */
export function ruleFindings(paragraphs: string[], facts: DocFacts): Omit<CorrectionItem, 'n'>[] {
  const out: Omit<CorrectionItem, 'n'>[] = [];
  const whole = fold(paragraphs.join('\n'));
  paragraphs.forEach((p, i) => {
    const off = p.match(OFFICIAL_IN_TEXT);
    if (off) out.push({ origin: 'RULE', severity: 'CRITIQUE', basis: 'INTERDIT', owner: 'JURISTE', paragraph: i, issue: 'Numéro officiel dans un projet : seul l’acte délivré par l’autorité peut le porter.', excerpt: off[0], proposal: '[à compléter après délivrance par l’autorité]' });
    const ph = p.match(PLACEHOLDER);
    // Les lignes de signature (« Fait à …, le ____ ») restent à remplir à la main.
    if (ph && !/fait (?:a|à)|signature|sign[ée]|: _{4,}\s*$/i.test(fold(p))) out.push({ origin: 'RULE', severity: 'MAJEURE', basis: 'A_COMPLETER', owner: 'CLIENT', paragraph: i, issue: 'Information laissée à compléter.', excerpt: ph[0], proposal: null });
    if (facts.capital && /capital/i.test(p)) {
      const amounts = digitsOf(p).filter(d => d.length >= 4);
      const wrong = amounts.find(d => Number(d) !== facts.capital);
      if (wrong && !amounts.includes(String(facts.capital))) {
        const shown = p.match(new RegExp(wrong.split('').join('[ \\u00a0\\u202f.]?')))?.[0];
        if (shown) out.push({ origin: 'RULE', severity: 'CRITIQUE', basis: 'DOSSIER', owner: 'JURISTE', paragraph: i, issue: `Le capital écrit ne correspond pas au capital confirmé dans le dossier (${fmtAmount(facts.capital)}).`, excerpt: shown, proposal: fmtAmount(facts.capital) });
      }
    }
  });
  if (facts.denomination && !whole.includes(fold(facts.denomination))) out.push({ origin: 'RULE', severity: 'MAJEURE', basis: 'DOSSIER', owner: 'JURISTE', paragraph: null, issue: `La dénomination confirmée « ${facts.denomination} » n’apparaît pas dans le document.`, excerpt: '', proposal: null });
  if (facts.manager && !whole.includes(fold(facts.manager))) out.push({ origin: 'RULE', severity: 'MINEURE', basis: 'DOSSIER', owner: 'JURISTE', paragraph: null, issue: `Le dirigeant confirmé « ${facts.manager} » n’est pas cité : à vérifier selon l’acte.`, excerpt: '', proposal: null });
  return out;
}

/** Valeurs qu'une proposition peut introduire : celles du dossier confirmé et celles déjà présentes dans l'extrait. */
function allowedDigits(facts: DocFacts, excerpt: string) {
  return new Set([...digitsOf(excerpt), ...(facts.capital ? [String(facts.capital)] : []), ...digitsOf(facts.address), ...digitsOf(facts.denomination)]);
}

/** Filtre la sortie de l'IA : extrait introuvable = proposition rejetée ; valeur nouvelle non confirmée = à compléter par le client. */
export function normalizeAiItems(raw: unknown, paragraphs: string[], facts: DocFacts): Omit<CorrectionItem, 'n'>[] {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as { items?: unknown })?.items) ? (raw as { items: unknown[] }).items : [];
  const out: Omit<CorrectionItem, 'n'>[] = [];
  for (const r of list.slice(0, 60)) {
    const o = (r ?? {}) as Record<string, unknown>;
    const issue = typeof o['issue'] === 'string' ? o['issue'].trim().slice(0, 400) : '';
    if (issue.length < 5 || VERDICT.test(issue)) continue;
    const severity: Severity = o['severity'] === 'CRITIQUE' || o['severity'] === 'MAJEURE' ? o['severity'] : 'MINEURE';
    const basisIn = String(o['basis'] ?? '');
    let basis: Basis = (['DOSSIER', 'COHERENCE', 'FORME', 'A_COMPLETER'] as const).find(b => b === basisIn) ?? 'FORME';
    const idx = Number(o['paragraph']);
    const paragraph = Number.isInteger(idx) && idx >= 0 && idx < paragraphs.length ? idx : null;
    const excerpt = typeof o['excerpt'] === 'string' ? o['excerpt'].slice(0, 300) : '';
    let proposal = typeof o['proposal'] === 'string' ? o['proposal'].trim().slice(0, 600) : null;
    let owner: Owner = 'JURISTE';
    if (paragraph === null || !excerpt || !paragraphs[paragraph]!.includes(excerpt)) {
      if (paragraph === null && !excerpt) { out.push({ origin: 'AI', severity, basis, owner, paragraph: null, issue, excerpt: '', proposal: null }); }
      continue; // extrait inventé ou déplacé : jamais de correction à l'aveugle
    }
    if (proposal !== null && (OFFICIAL_IN_TEXT.test(proposal) || VERDICT.test(proposal))) proposal = null;
    if (proposal !== null) {
      const allowed = allowedDigits(facts, excerpt);
      if (digitsOf(proposal).some(d => !allowed.has(d))) { proposal = null; basis = 'A_COMPLETER'; owner = 'CLIENT'; }
    }
    if (proposal === excerpt) proposal = null;
    if (basis === 'A_COMPLETER' && proposal === null) owner = 'CLIENT';
    out.push({ origin: 'AI', severity, basis, owner, paragraph, issue, excerpt, proposal });
  }
  return out;
}

/** Règles d'abord, puis IA sans doublon (même paragraphe et même extrait), numérotées et bornées. */
export function mergeFindings(rules: Omit<CorrectionItem, 'n'>[], ai: Omit<CorrectionItem, 'n'>[]): CorrectionItem[] {
  const seen = new Set<string>();
  const order: Record<Severity, number> = { CRITIQUE: 0, MAJEURE: 1, MINEURE: 2 };
  // Un blanc déjà expliqué par l'IA sur le même paragraphe n'est pas listé deux fois.
  const covered = (r: Omit<CorrectionItem, 'n'>) => r.origin === 'RULE' && r.basis === 'A_COMPLETER' && ai.some(a => a.paragraph === r.paragraph && a.excerpt.includes(r.excerpt));
  const all = [...rules.filter(r => !covered(r)), ...ai].filter(i => { const k = `${i.paragraph}:${i.excerpt || i.issue}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return all.slice(0, MAX_ITEMS).sort((a, b) => order[a.severity] - order[b.severity] || (a.paragraph ?? 1e9) - (b.paragraph ?? 1e9)).map((i, k) => ({ ...i, n: k + 1 }));
}

/** Dernière décision par proposition (l'historique complet reste conservé). */
export function latestDecisions(rows: DecisionRow[]): Map<number, DecisionRow> {
  const m = new Map<number, DecisionRow>();
  for (const r of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) m.set(r.item_n, r);
  return m;
}

export function decisionError(item: CorrectionItem | undefined, decision: unknown, comment: unknown): string | null {
  if (!item) return 'Proposition introuvable.';
  if (decision !== 'ACCEPTED' && decision !== 'REJECTED' && decision !== 'ASK_CLIENT') return 'Décision inconnue.';
  if (typeof comment !== 'string' || comment.trim().length < 3) return 'Indique le motif de ta décision.';
  if (decision === 'ACCEPTED' && item.proposal === null) return 'Rien à remplacer automatiquement : demande l’information au client ou écarte la remarque.';
  return null;
}

/** Applique les seules propositions acceptées, paragraphe par paragraphe ; un extrait qui n'est plus présent est ignoré. */
export function applyAccepted(paragraphs: string[], items: CorrectionItem[], decisions: Map<number, DecisionRow>) {
  const next = [...paragraphs];
  const applied: number[] = [], skipped: number[] = [];
  for (const it of items) {
    if (decisions.get(it.n)?.decision !== 'ACCEPTED' || it.proposal === null || it.paragraph === null) continue;
    const p = next[it.paragraph] ?? '';
    if (!it.excerpt || !p.includes(it.excerpt)) { skipped.push(it.n); continue; }
    next[it.paragraph] = p.replace(it.excerpt, it.proposal).replace(/\s{2,}/g, ' ').trim();
    applied.push(it.n);
  }
  const changed = new Map<number, string>();
  next.forEach((t, i) => { if (t !== paragraphs[i]) changed.set(i, t); });
  return { changed, applied, skipped };
}

/** Clé d'idempotence : même précontrôle + mêmes propositions acceptées = même version corrigée. */
export const correctionKey = (precheckId: string, applied: number[]) => `${precheckId}:${[...applied].sort((a, b) => a - b).join(',')}`;
