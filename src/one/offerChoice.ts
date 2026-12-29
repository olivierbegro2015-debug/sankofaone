// The offer (TPE or PME) and the duration chosen before payment, kept on the device until the payment succeeds.
// It only preselects buttons: the amount is always decided by the server from the product.

export type OfferPeriod = 'monthly' | 'annual';
export type OfferTier = 'TPE' | 'PME';
/** `open`: Mon abonnement still has to be opened for this choice (once). */
export type OfferChoice = { tier: OfferTier | null; period: OfferPeriod; open: boolean };

const KEY = 'sankofa.offre';
const MAX_AGE_MS = 3 * 24 * 3600 * 1000;

export const offerProduct = (tier: OfferTier, period: OfferPeriod) => (period === 'annual' ? (`${tier}_AN` as const) : tier);

export const offerSignupHref = (tier: string, period: OfferPeriod) => `/?mode=signup&offre=${tier}&periode=${period === 'annual' ? 'an' : 'mois'}`;

// Storage is resolved inside the try: reading `localStorage` itself throws when the browser denies access.
export function readOfferChoice(store?: Pick<Storage, 'getItem'>, now = Date.now()): OfferChoice | null {
  try {
    const raw = (store ?? localStorage).getItem(KEY); if (!raw) return null;
    const v = JSON.parse(raw) as { tier?: unknown; period?: unknown; open?: unknown; at?: unknown };
    if (typeof v.at !== 'number' || now - v.at > MAX_AGE_MS || (v.period !== 'monthly' && v.period !== 'annual')) return null;
    return { tier: v.tier === 'TPE' || v.tier === 'PME' ? v.tier : null, period: v.period, open: v.open === true };
  } catch { return null; }
}

export function saveOfferChoice(choice: OfferChoice, store?: Pick<Storage, 'setItem'>, now = Date.now()): void {
  try { (store ?? localStorage).setItem(KEY, JSON.stringify({ ...choice, at: now })); } catch { /* storage unavailable */ }
}

export function forgetOfferChoice(store?: Pick<Storage, 'removeItem'>): void {
  try { (store ?? localStorage).removeItem(KEY); } catch { /* storage unavailable */ }
}

/** Keeps `?offre=TPE&periode=an` from an address. Without `periode`, the duration already chosen stays (monthly by default). */
export function captureOfferChoice(search: string, store?: Pick<Storage, 'getItem' | 'setItem'>, now = Date.now()): OfferChoice | null {
  const q = new URLSearchParams(search);
  const tier = q.get('offre');
  if (tier !== 'TPE' && tier !== 'PME') return null;
  const asked = q.get('periode');
  const period: OfferPeriod = asked === 'an' ? 'annual' : asked === 'mois' ? 'monthly' : readOfferChoice(store, now)?.period ?? 'monthly';
  const choice: OfferChoice = { tier, period, open: true };
  saveOfferChoice(choice, store, now);
  return choice;
}
