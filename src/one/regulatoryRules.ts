// Lot B (F21) : règles versionnées, browser-safe et déterministes (aucune IA ne choisit ni ne publie).
/* eslint-disable @typescript-eslint/no-explicit-any -- untrusted JSON input is checked field by field */
// Une règle n'est utilisée pour un acte que si une version PUBLIÉE est en vigueur à la date du dossier.

export const RULE_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'RETIRED'] as const;
export type RuleStatus = (typeof RULE_STATUSES)[number];
export const RULE_STATUS_LABEL: Record<RuleStatus, string> = { DRAFT: 'Brouillon', IN_REVIEW: 'En relecture', APPROVED: 'Approuvée', PUBLISHED: 'Publiée', RETIRED: 'Retirée' };
export const RULE_CATEGORIES = ['corporate_change', 'contract', 'formalization', 'tax', 'other'] as const;
export type RuleCategory = (typeof RULE_CATEGORIES)[number];
export const RULE_CATEGORY_LABEL: Record<RuleCategory, string> = { corporate_change: 'Modification d’entreprise', contract: 'Contrat', formalization: 'Création d’entreprise', tax: 'Impôts', other: 'Autre' };

/** Droits d'un second relecteur ; un administrateur global les a tous. */
export const REVIEWER_RIGHTS = ['rules', 'publish', 'documents', 'acts'] as const;
export type ReviewerRight = (typeof REVIEWER_RIGHTS)[number];
export const REVIEWER_RIGHT_LABEL: Record<ReviewerRight, string> = {
  rules: 'Écrire et approuver des règles',
  publish: 'Publier une règle approuvée par une autre personne',
  documents: 'Relire les documents produits par Sankofa',
  acts: 'Valider les modèles d’actes (juriste local de Legalis Africa)',
};
/** Ce que le second relecteur ne voit jamais, quels que soient ses droits. */
export const REVIEWER_NEVER = ['Le back-office', 'Les paiements et les abonnements', 'Les comptes des clients', 'Les réglages et les interrupteurs', 'Les autres pays que les siens'];

export type Majority = { type: 'unanimity' } | { type: 'fraction'; num: number; den: number; base: 'capital' | 'present'; strict: boolean };
export type Quorum = { num: number; den: number } | null;
export type RuleBody = { kind: 'decision'; organ: string; majority: Majority; quorum: Quorum; pieces: string[]; deadlineDays: number | null };
export type CaseInput = { total: number; present: number; votesFor: number };
export type RuleCase = { name: string; input: CaseInput; expected: { adopted: boolean } };
export type Outcome = { adopted: boolean; reason: 'ADOPTED' | 'QUORUM_NOT_MET' | 'MAJORITY_NOT_MET' };
export type CaseResult = { name: string; expected: boolean; got: boolean; reason: Outcome['reason']; pass: boolean };

export type RuleVersion = {
  id: string; version: number; status: RuleStatus; body: RuleBody; cases: RuleCase[];
  sourceTitle: string; sourceUrl: string | null; effectiveFrom: string; effectiveTo: string | null; checksum: string;
  authorId: string; approvedBy: string | null; publishedBy: string | null;
};
export type RuleActor = { id: string; countries: 'ALL' | string[]; rights: readonly ReviewerRight[] };

const int = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : '';

/** Résultat déterministe d'une décision : quorum puis majorité, en nombres entiers. */
export function evaluateDecision(body: RuleBody, input: CaseInput): Outcome {
  const { total, present, votesFor } = input;
  if (body.quorum && present * body.quorum.den < body.quorum.num * total) return { adopted: false, reason: 'QUORUM_NOT_MET' };
  const m = body.majority;
  if (m.type === 'unanimity') return votesFor === total ? { adopted: true, reason: 'ADOPTED' } : { adopted: false, reason: 'MAJORITY_NOT_MET' };
  const base = m.base === 'present' ? present : total;
  const left = votesFor * m.den, right = m.num * base;
  const ok = m.strict ? left > right : left >= right;
  return ok ? { adopted: true, reason: 'ADOPTED' } : { adopted: false, reason: 'MAJORITY_NOT_MET' };
}

export function runCases(body: RuleBody, cases: readonly RuleCase[]): CaseResult[] {
  return cases.map(c => { const o = evaluateDecision(body, c.input); return { name: c.name, expected: c.expected.adopted, got: o.adopted, reason: o.reason, pass: o.adopted === c.expected.adopted }; });
}
export const casesPass = (body: RuleBody, cases: readonly RuleCase[]) => cases.length > 0 && runCases(body, cases).every(r => r.pass);

export type DraftInput = { body: RuleBody; cases: RuleCase[]; sourceTitle: string; sourceUrl: string | null; effectiveFrom: string; effectiveTo: string | null; aiAssisted: boolean };

/** Contrôle d'un brouillon ; renvoie un message simple ou la valeur nettoyée. */
type RawObj<K extends string> = { [P in K]?: unknown };
const obj = <K extends string>(v: unknown): RawObj<K> => (v && typeof v === 'object' ? v : {}) as RawObj<K>;
type RawCase = { name?: unknown; input?: unknown; expected?: { adopted?: unknown } | null } | null | undefined;

export function parseDraft(raw: unknown): { error: string } | { value: DraftInput } {
  const o = obj<'body' | 'cases' | 'sourceTitle' | 'sourceUrl' | 'effectiveFrom' | 'effectiveTo' | 'aiAssisted'>(raw);
  const b = obj<'organ' | 'majority' | 'quorum' | 'pieces' | 'deadlineDays'>(o.body);
  const organ = clean(b.organ, 200);
  if (organ.length < 3) return { error: 'Indique l’organe qui décide.' };
  let majority: Majority;
  const m = obj<'type' | 'num' | 'den' | 'base' | 'strict'>(b.majority);
  if (m.type === 'unanimity') majority = { type: 'unanimity' };
  else if (m.type === 'fraction' && int(m.num, 1, 100) && int(m.den, 1, 100) && m.num <= m.den && (m.base === 'capital' || m.base === 'present') && typeof m.strict === 'boolean') majority = { type: 'fraction', num: m.num, den: m.den, base: m.base, strict: m.strict };
  else return { error: 'La majorité est incomplète.' };
  let quorum: Quorum = null;
  if (b.quorum != null) { const qq = obj<'num' | 'den'>(b.quorum); if (!int(qq.num, 1, 100) || !int(qq.den, 1, 100) || qq.num > qq.den) return { error: 'Le quorum est incomplet.' }; quorum = { num: qq.num, den: qq.den }; }
  const pieces = Array.isArray(b.pieces) ? b.pieces.map((p: unknown) => clean(p, 200)).filter(Boolean).slice(0, 30) : [];
  const deadlineDays = b.deadlineDays == null ? null : int(b.deadlineDays, 1, 365) ? b.deadlineDays : NaN;
  if (Number.isNaN(deadlineDays)) return { error: 'Le délai doit être un nombre de jours entre 1 et 365.' };
  const rawCases: RawCase[] = Array.isArray(o.cases) ? (o.cases as RawCase[]).slice(0, 40) : [];
  const cases: RuleCase[] = [];
  for (const c of rawCases) {
    const i = obj<'total' | 'present' | 'votesFor'>(c?.input);
    const name = clean(c?.name, 120);
    if (!name || !int(i.total, 1, 1e9) || !int(i.present, 0, 1e9) || !int(i.votesFor, 0, 1e9) || i.present > i.total || i.votesFor > i.total || typeof c?.expected?.adopted !== 'boolean') return { error: 'Un cas témoin est incomplet (nom, total, présents, voix pour, résultat attendu).' };
    if (majority.type === 'fraction' && majority.base === 'present' && i.votesFor > i.present) return { error: `Cas « ${name} » : plus de voix pour que de présents.` };
    cases.push({ name, input: { total: i.total, present: i.present, votesFor: i.votesFor }, expected: { adopted: c?.expected?.adopted === true } });
  }
  const sourceTitle = clean(o.sourceTitle, 300);
  if (sourceTitle.length < 3) return { error: 'Indique la source officielle (texte et article).' };
  const sourceUrl = clean(o.sourceUrl, 500) || null;
  if (sourceUrl && !/^https:\/\/[^\s]+$/.test(sourceUrl)) return { error: 'Le lien de la source doit commencer par https://.' };
  if (!isDay(o.effectiveFrom)) return { error: 'Indique la date d’effet.' };
  const effectiveTo = o.effectiveTo ? (isDay(o.effectiveTo) ? o.effectiveTo : '') : null;
  if (effectiveTo === '' || (effectiveTo && effectiveTo <= o.effectiveFrom)) return { error: 'La date de fin doit être après la date d’effet.' };
  return { value: { body: { kind: 'decision', organ, majority, quorum, pieces, deadlineDays }, cases, sourceTitle, sourceUrl, effectiveFrom: o.effectiveFrom, effectiveTo, aiAssisted: o.aiAssisted === true } };
}

/** JSON à clés triées : la même règle donne toujours la même empreinte. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().filter(k => (v as Record<string, unknown>)[k] !== undefined).map(k => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
export const draftFingerprintInput = (d: DraftInput) => canonical({ body: d.body, cases: d.cases, sourceTitle: d.sourceTitle, sourceUrl: d.sourceUrl, effectiveFrom: d.effectiveFrom, effectiveTo: d.effectiveTo });

/** Version en vigueur à une date : seulement PUBLIÉE, date d'effet atteinte, pas expirée ; la plus récente gagne. */
export function ruleAt<T extends Pick<RuleVersion, 'status' | 'effectiveFrom' | 'effectiveTo' | 'version'>>(versions: readonly T[], day: string): T | null {
  return versions.filter(v => v.status === 'PUBLISHED' && v.effectiveFrom <= day && (!v.effectiveTo || day < v.effectiveTo))
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.version - a.version)[0] ?? null;
}

export function canActOnCountry(actor: RuleActor, country: string) {
  return actor.countries === 'ALL' || (country !== 'OHADA' && actor.countries.includes(country));
}
const has = (actor: RuleActor, r: ReviewerRight) => actor.rights.includes(r);

/** Deux personnes : l'auteur ne peut ni approuver ni publier sa règle ; publication seulement si les cas témoins passent. */
export function transitionError(action: 'submit' | 'approve' | 'send_back' | 'publish' | 'retire', v: Pick<RuleVersion, 'status' | 'authorId' | 'body' | 'cases'>, actor: RuleActor): string | null {
  if (action === 'submit') {
    if (v.status !== 'DRAFT') return 'Seul un brouillon peut être envoyé en relecture.';
    if (!has(actor, 'rules')) return 'Tu n’as pas le droit d’écrire des règles.';
    if (!casesPass(v.body, v.cases)) return 'Ajoute au moins un cas témoin et vérifie que tous donnent le résultat attendu.';
    return null;
  }
  if (action === 'approve' || action === 'send_back') {
    if (v.status !== 'IN_REVIEW') return 'Cette version n’est pas en relecture.';
    if (!has(actor, 'rules')) return 'Tu n’as pas le droit d’approuver des règles.';
    if (action === 'approve' && v.authorId === actor.id) return 'Une autre personne que l’auteur doit approuver cette règle.';
    return null;
  }
  if (action === 'publish') {
    if (v.status !== 'APPROVED') return 'Seule une version approuvée peut être publiée.';
    if (!has(actor, 'publish')) return 'Tu n’as pas le droit de publier des règles.';
    if (v.authorId === actor.id) return 'Une autre personne que l’auteur doit publier cette règle.';
    if (!casesPass(v.body, v.cases)) return 'Un cas témoin ne donne plus le résultat attendu : publication refusée.';
    return null;
  }
  if (v.status === 'RETIRED') return 'Cette version est déjà retirée.';
  if (v.status === 'PUBLISHED' ? !has(actor, 'publish') : !has(actor, 'rules')) return 'Tu n’as pas le droit de retirer cette version.';
  return null;
}

/** Retour arrière : retirer la version en vigueur, seulement si une version publiée précédente reprend sa place. */
export function rollbackPlan<T extends Pick<RuleVersion, 'id' | 'status' | 'effectiveFrom' | 'effectiveTo' | 'version'>>(versions: readonly T[], day: string): { error: string } | { retire: T; back: T } {
  const current = ruleAt(versions, day);
  if (!current) return { error: 'Aucune version n’est en vigueur aujourd’hui.' };
  const back = ruleAt(versions.filter(v => v.id !== current.id), day);
  if (!back) return { error: 'Aucune version précédente publiée : retire plutôt la règle.' };
  return { retire: current, back };
}

/** Lisible pour un client : « Plus de la moitié du capital », « À l'unanimité »… */
export function majorityText(m: Majority): string {
  if (m.type === 'unanimity') return 'À l’unanimité';
  const frac = m.num === 1 && m.den === 2 ? 'la moitié' : `${m.num}/${m.den}`;
  return `${m.strict ? 'Plus de' : 'Au moins'} ${frac} ${m.base === 'capital' ? 'des parts' : 'des voix présentes'}`;
}
