// COLLECTIF F02-01 : aide aux bénéficiaires d'une campagne (browser-safe, shared by screens, engine and tests).
// The campaign chooses its formula (share in %, fixed amount or free), its conditions and both limits (places
// and budget). One person proposes, another validates; the covered part is billed to the agency (paid by the
// institution or its funder), the beneficiary pays only the rest. The aid is decided before the dossier opens,
// because charges are frozen once created. No sex or age is stored: only "the person is in the target public".
import type { ChargeDraft } from './tariff';

export const AID_VERSION = 'DESK-AID-2026-11-15.1';
export const AID_MODES = ['NONE', 'PERCENT', 'FIXED', 'FREE'] as const;
export type AidMode = (typeof AID_MODES)[number];
export const AID_MODE_LABEL: Record<AidMode, string> = { NONE: 'Pas d’aide', PERCENT: 'Une part des frais (en %)', FIXED: 'Un montant fixe par bénéficiaire', FREE: 'Tout est pris en charge' };

export const AID_CONDITIONS = ['TERRITORY', 'NOT_REGISTERED', 'TARGET_PUBLIC', 'SMALL_REVENUE'] as const;
export type AidCondition = (typeof AID_CONDITIONS)[number];
export const AID_CONDITION_LABEL: Record<AidCondition, string> = {
  TERRITORY: 'Activité dans le territoire de la campagne', NOT_REGISTERED: 'Pas encore immatriculé', TARGET_PUBLIC: 'Femmes ou jeunes', SMALL_REVENUE: 'Petit chiffre d’affaires',
};
export const TARGET_PUBLICS = ['WOMEN', 'YOUTH', 'WOMEN_OR_YOUTH'] as const;
export type TargetPublic = (typeof TARGET_PUBLICS)[number];
export const TARGET_PUBLIC_LABEL: Record<TargetPublic, string> = { WOMEN: 'Femmes', YOUTH: 'Jeunes', WOMEN_OR_YOUTH: 'Femmes ou jeunes' };

export type AidPolicy = {
  mode: AidMode; percent?: number | undefined; amount?: number | undefined; places?: number | undefined; budget?: number | undefined; funder?: string | undefined;
  conditions?: AidCondition[] | undefined; revenueCap?: number | undefined; targetPublic?: TargetPublic | undefined; youthMaxAge?: number | undefined;
};
const MAX_MONEY = 10_000_000_000;
const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** First error of a campaign aid policy, or ''. Both limits (places and budget) are required when there is an aid. */
export function aidPolicyError(p: AidPolicy | undefined | null): string {
  if (!p || p.mode === 'NONE') return '';
  if (!(AID_MODES as readonly string[]).includes(p.mode)) return 'Choisis la formule de l’aide.';
  if (p.mode === 'PERCENT' && !int(p.percent, 1, 99)) return 'Indique la part prise en charge, entre 1 et 99 %.';
  if (p.mode === 'FIXED' && !int(p.amount, 1, 5_000_000)) return 'Indique le montant de l’aide par bénéficiaire.';
  if (!int(p.places, 1, 1_000_000)) return 'Indique le nombre de places de l’aide.';
  if (!int(p.budget, 1, MAX_MONEY)) return 'Indique le budget total de l’aide.';
  if (typeof p.funder !== 'string' || p.funder.trim().length < 2 || p.funder.length > 120) return 'Écris qui finance l’aide (2 à 120 caractères).';
  const c = p.conditions ?? [];
  if (!Array.isArray(c) || new Set(c).size !== c.length || c.some(x => !(AID_CONDITIONS as readonly string[]).includes(x))) return 'Condition inconnue.';
  if (c.includes('SMALL_REVENUE') && !int(p.revenueCap, 1, MAX_MONEY)) return 'Indique le plafond de chiffre d’affaires par an.';
  if (c.includes('TARGET_PUBLIC')) {
    if (!(TARGET_PUBLICS as readonly string[]).includes(String(p.targetPublic))) return 'Choisis le public visé : femmes, jeunes, ou les deux.';
    if (p.targetPublic !== 'WOMEN' && !int(p.youthMaxAge, 15, 40)) return 'Indique l’âge maximum des jeunes (15 à 40 ans).';
  }
  return '';
}
export const hasAid = (p: AidPolicy | undefined | null): p is AidPolicy => Boolean(p && p.mode !== 'NONE' && !aidPolicyError(p));

/** What the proposer confirms for one condition (no sex, age or revenue figure is stored). */
export function conditionCheck(c: AidCondition, p: AidPolicy, territory: string): string {
  if (c === 'TERRITORY') return territory ? `L’activité est dans le territoire de la campagne : ${territory}.` : 'L’activité est dans le territoire de la campagne.';
  if (c === 'NOT_REGISTERED') return 'L’activité n’est pas encore immatriculée.';
  if (c === 'SMALL_REVENUE') return `Le chiffre d’affaires déclaré est sous ${(p.revenueCap ?? 0).toLocaleString('fr-FR')} par an.`;
  const who = p.targetPublic === 'WOMEN' ? 'une femme' : p.targetPublic === 'YOUTH' ? `un jeune de ${p.youthMaxAge} ans ou moins` : `une femme ou un jeune de ${p.youthMaxAge} ans ou moins`;
  return `L’entrepreneur est ${who}.`;
}

export type AidAnswers = Partial<Record<AidCondition, boolean>>;
/** Every required condition must be confirmed; "pas encore immatriculé" is also read from the census (RCCM). */
export function aidEligibility(p: AidPolicy, answers: AidAnswers, census: { hasRccm: boolean }): { eligible: boolean; missing: AidCondition[] } {
  const missing = (p.conditions ?? []).filter(c => answers[c] !== true || (c === 'NOT_REGISTERED' && census.hasRccm));
  return { eligible: missing.length === 0, missing };
}

/** Amount covered for one beneficiary, from what the beneficiary would pay without aid. */
export function aidCoverage(p: AidPolicy, entrepreneurTotal: number): number {
  const base = Math.max(0, Math.round(entrepreneurTotal));
  if (p.mode === 'FREE') return base;
  if (p.mode === 'PERCENT') return Math.min(base, Math.round(base * (p.percent ?? 0) / 100));
  if (p.mode === 'FIXED') return Math.min(base, p.amount ?? 0);
  return 0;
}

/** Moves the covered amount from the beneficiary's due charges to the agency, fee type by fee type. */
export function applyAid(charges: ChargeDraft[], covered: number): ChargeDraft[] {
  let left = Math.max(0, Math.round(covered));
  const out = charges.map(c => ({ ...c }));
  for (const c of out) {
    if (!left || c.payer !== 'ENTREPRENEUR' || c.status !== 'DUE') continue;
    const take = Math.min(left, c.amount);
    if (!take) continue;
    c.amount -= take; left -= take;
    const agency = out.find(a => a.type === c.type && a.payer === 'AGENCY');
    if (agency) agency.amount += take; else out.push({ type: c.type, payer: 'AGENCY', amount: take, status: 'DUE' });
  }
  return out.filter(c => c.amount > 0);
}

export const AID_ACTIONS = ['PROPOSED', 'VALIDATED', 'REJECTED', 'WITHDRAWN'] as const;
export type AidAction = (typeof AID_ACTIONS)[number];
export const AID_STATE_LABEL: Record<AidAction | 'NONE', string> = { NONE: 'Pas demandée', PROPOSED: 'Proposée, à valider', VALIDATED: 'Accordée par la campagne', REJECTED: 'Refusée', WITHDRAWN: 'Retirée' };
export type AidDecision = { action: AidAction; actorId: string; coveredAmount: number; createdAt: string };
/** Latest decision of one beneficiary (append-only journal). */
export const aidState = (rows: AidDecision[]): AidDecision | null => [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1) ?? null;

/** Who may do what next; '' when allowed. The proposer never validates their own proposal. */
export function aidStepError(step: AidAction, current: AidDecision | null, actorId: string, opened: boolean): string {
  if (opened) return 'Le dossier est déjà ouvert : ses frais sont fixés. L’aide se décide avant l’ouverture.';
  if (step === 'PROPOSED') return !current || current.action === 'REJECTED' || current.action === 'WITHDRAWN' ? '' : 'Une aide est déjà proposée ou accordée pour cet entrepreneur.';
  if (step === 'VALIDATED' || step === 'REJECTED') {
    if (current?.action !== 'PROPOSED') return 'Aucune proposition d’aide à décider.';
    if (current.actorId === actorId) return 'Une autre personne doit valider : tu as fait la proposition.';
    return '';
  }
  return current?.action === 'PROPOSED' || current?.action === 'VALIDATED' ? '' : 'Aucune aide à retirer.';
}

/** Places and budget already used by a campaign (beneficiaries whose latest decision is VALIDATED). */
export function aidUsage(latest: (AidDecision | null)[]): { places: number; budget: number } {
  const v = latest.filter((d): d is AidDecision => d?.action === 'VALIDATED');
  return { places: v.length, budget: v.reduce((s, d) => s + d.coveredAmount, 0) };
}
export function aidLimitError(p: AidPolicy, used: { places: number; budget: number }, covered: number): string {
  if (used.places + 1 > (p.places ?? 0)) return 'Toutes les places de l’aide de cette campagne sont prises.';
  if (used.budget + covered > (p.budget ?? 0)) return 'Le budget de l’aide de cette campagne ne suffit plus pour cet entrepreneur.';
  return '';
}
