// Browser-safe referral rules. The server applies them; the UI only displays them.
export const REFERRAL_DISCOUNT_RATE = 0.10; // filleul (ou client amené par un partenaire) : 10 % sur son premier paiement
export const REFERRER_FREE_DAYS = 30; // parrain : 1 mois d'abonnement offert (jamais pour un partenaire validé)
export const REFERRAL_CLAIM_WINDOW_DAYS = 7; // le code doit être saisi dans les 7 jours suivant l'inscription

export const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const isReferralCode = (code: string) => /^[A-F0-9]{8}$/.test(code);

/** Amount the referred client pays on their first payment (whole FCFA, rounded down in their favour). */
export const referredPrice = (amount: number) => amount - Math.ceil(amount * REFERRAL_DISCOUNT_RATE);

/** Start date of the referrer's free month: right after their current subscription ends, or now. */
export function rewardStart(now: Date, activeSince: Date | null, days = 30): Date {
  if (!activeSince) return now;
  const end = new Date(activeSince.getTime() + days * 864e5);
  return end > now ? end : now;
}

/** Public desk professions (GUDE-PME, CEPICI, agences PME, administrations): mirrored by the database trigger. */
const DESK_PROFESSIONS = ['administration', 'gude_pme', 'agence_pme', 'cepici'];

/**
 * Omnicanal lot 3 (Olivier, 18 nov. 2026). Who the referrer is decides the reward:
 * - DESK: a desk agent or a public institution — cannot refer at all;
 * - PARTNER: an approved partner — only its commission, never the free month;
 * - CLIENT: everyone else — 1 free month once the referred client has paid.
 * The referred client always gets 10 % off the first payment (except with a desk, which cannot refer).
 */
export type ReferrerRole = 'DESK' | 'PARTNER' | 'CLIENT';
export function referrerRole(p: { activeDeskAgent: boolean; application: { status: string; profession: string } | null }): ReferrerRole {
  if (p.activeDeskAgent) return 'DESK';
  const a = p.application;
  if (a && a.status !== 'REJECTED' && DESK_PROFESSIONS.includes(a.profession)) return 'DESK';
  if (a?.status === 'APPROVED') return 'PARTNER';
  return 'CLIENT';
}
export type RewardKind = 'FREE_MONTH' | 'COMMISSION_ONLY' | 'NONE';
export const rewardKindFor = (role: ReferrerRole): RewardKind => role === 'DESK' ? 'NONE' : role === 'PARTNER' ? 'COMMISSION_ONLY' : 'FREE_MONTH';

export type ReferralHistoryItem = { createdAt: string; status: 'PENDING' | 'REWARDED'; rewardedAt: string | null; rewardKind: RewardKind | null };
/** Short French label for one line of the referrer's history (translated by L() in the UI). */
export function historyLabel(item: ReferralHistoryItem): string {
  if (item.status !== 'REWARDED') return 'Inscrit, pas encore de paiement';
  if (item.rewardKind === 'COMMISSION_ONLY') return 'A payé : commission partenaire';
  if (item.rewardKind === 'NONE') return 'A payé : aucun avantage';
  return 'A payé : 1 mois offert';
}

/** A referral between two accounts that are members of the same business is self-referral in disguise. */
export const sharesBusiness = (a: string[], b: string[]) => { const set = new Set(a); return b.some(x => set.has(x)); };
