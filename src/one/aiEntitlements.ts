// Cahier IA (CDC-SKO-AI-FINOPS-1.0), lot 1 : droits IA par offre, appartenant au dossier ou à l'entreprise.
// Règles pures, versionnées. Lot 1 = MODE OBSERVATION : on compte et on note un dépassement, on ne bloque jamais.
// Le plafond effectif reste le plus strict entre ces droits, les limites journalières (aiBudget) et le budget global.
import type { PlanId } from './payments';

export const AI_POLICY_VERSION = 'AI-RIGHTS-2026-11-2'; // lot 2 : voix mesurée en secondes
/** ENFORCE since 24/11/2026 (Olivier): a call beyond the wallet's quota is refused; voice is measured after the fact and only counted. */
export const AI_RIGHTS_MODE = 'ENFORCE' as 'SHADOW' | 'ENFORCE';
export const AI_QUOTA_MESSAGE = 'Tu as utilisé toutes tes demandes à l’assistant prévues par ton offre pour cette période. Elles reviennent à la prochaine période, ou avec une offre supérieure.';
/** Refuse only a fresh request over quota, in enforcement mode. */
export const quotaRefused = (r: { duplicate: boolean; would_block: boolean } | null): boolean => AI_RIGHTS_MODE === 'ENFORCE' && Boolean(r && !r.duplicate && r.would_block);
export type AiCategory = 'text' | 'pieces' | 'contract' | 'voice' | 'translate';
export type WalletKind = 'DISCOVERY' | 'DOSSIER' | 'TPE' | 'PME' | 'UNRESOLVED';

/** Quotas validés par le propriétaire le 20 nov. 2026 (voix en minutes : mesurée au lot 2). */
export const AI_QUOTAS: Record<Exclude<WalletKind, 'UNRESOLVED'>, Record<AiCategory, number>> = {
  DISCOVERY: { text: 3, pieces: 0, contract: 0, voice: 0, translate: 0 },
  DOSSIER: { text: 25, pieces: 5, contract: 0, voice: 5, translate: 5 },
  TPE: { text: 40, pieces: 2, contract: 0, voice: 10, translate: 5 },
  PME: { text: 120, pieces: 10, contract: 5, voice: 30, translate: 20 },
};
/** Fonctions comptées, par catégorie. Les autres (équipe, traductions de la plateforme, guide public) ne relèvent pas des droits client. */
export const FEATURE_CATEGORY: Record<string, AiCategory | undefined> = {
  assistant: 'text', identity_ocr: 'pieces', utility_bill: 'pieces', receipt_ocr: 'pieces', contract_review: 'contract', translate_user: 'translate',
  // Lot 2 : lecture à voix haute (synthèse) et transcription par un moteur autorisé, comptées en secondes.
  voice_tts: 'voice', voice_asr: 'voice',
};
/** Unité du journal : la voix se compte en secondes (quota en minutes × 60), le reste en appels. */
export const unitOf = (category: AiCategory): 'call' | 'second' => category === 'voice' ? 'second' : 'call';
export const quotaUnits = (category: AiCategory, quota: number): number => category === 'voice' ? quota * 60 : quota;
/** Fonctions liées à la constitution : elles consomment d'abord le portefeuille du dossier. */
const DOSSIER_FEATURES = new Set(['identity_ocr', 'utility_bill']);
export const DOSSIER_EXTRA_DAYS = 30;
const DAY = 864e5, PERIOD = 30 * DAY;

export type RightsContext = {
  userId: string;
  /** null : aucune entreprise ; 'MANY' : plusieurs entreprises et aucune désignée par l'appel. */
  businessId: string | null | 'MANY';
  formed: boolean;
  /** Formalisation payée (PAID) ou prise en charge par convention ; preuve officielle éventuelle. */
  dossier: { paidAt: string; proofAt: string | null } | null;
  /** Abonnement en cours (ACTIVE ou GRACE) : début de la suite de périodes et fin des jours payés. */
  plan: { plan: PlanId; state: 'ACTIVE' | 'GRACE'; startedAt: string; expiresAt: string } | null;
};
export type Wallet = { kind: WalletKind; key: string; quota: number };

export function dossierActive(d: RightsContext['dossier'], now: number): boolean {
  if (!d) return false;
  if (!d.proofAt) return true; // dossier en attente officielle : jamais coupé arbitrairement
  return now < Date.parse(d.proofAt) + DOSSIER_EXTRA_DAYS * DAY;
}
/** Clé de la période payée en cours (remise à zéro à la date d'abonnement, pas au 1er du mois) ; en grâce, la dernière période payée : pas de nouveau lot. */
export function periodKey(startedAt: string, expiresAt: string, now: number): string {
  const s = Date.parse(startedAt), e = Date.parse(expiresAt);
  const last = Math.max(0, Math.ceil((e - s) / PERIOD) - 1);
  const idx = Math.min(last, Math.max(0, Math.floor((now - s) / PERIOD)));
  return new Date(s + idx * PERIOD).toISOString().slice(0, 10);
}

export function pickWallet(feature: string, c: RightsContext, now = Date.now()): Wallet | null {
  const category = FEATURE_CATEGORY[feature];
  if (!category) return null;
  if (c.businessId === 'MANY') return { kind: 'UNRESOLVED', key: `unresolved:${c.userId}`, quota: 0 };
  const bid = c.businessId;
  const dossier = bid && dossierActive(c.dossier, now) ? { kind: 'DOSSIER' as const, key: `dossier:${bid}`, quota: AI_QUOTAS.DOSSIER[category] } : null;
  const plan = bid && c.plan ? { kind: c.plan.plan, key: `plan:${bid}:${periodKey(c.plan.startedAt, c.plan.expiresAt, now)}`, quota: AI_QUOTAS[c.plan.plan][category] } : null;
  // Priorité au dossier pour la constitution (pièces, et toute question tant que l'entreprise n'est pas créée).
  if (dossier && (DOSSIER_FEATURES.has(feature) || !c.formed)) return dossier;
  if (plan) return plan;
  if (dossier) return dossier;
  return { kind: 'DISCOVERY', key: `discovery:${c.userId}`, quota: AI_QUOTAS.DISCOVERY[category] };
}
