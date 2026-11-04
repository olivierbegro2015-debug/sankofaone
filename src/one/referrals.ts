// Browser-safe referral rules. The server applies them; the UI only displays them.
export const REFERRAL_DISCOUNT_RATE = 0.10; // filleul : 10 % sur son premier paiement
export const REFERRER_FREE_DAYS = 30; // parrain : 1 mois d'abonnement offert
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
