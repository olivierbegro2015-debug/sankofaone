// Return to a public journey (partner application, OSC, batch/claim links) after signing in or confirming the
// e-mail address. Closed list: never an open redirect.
const SAFE_NEXT = ['/partenaires', '/partenaires?carte=1', '/osc'];
const KEY = 'sankofa.next';
const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
// Exact internal destinations only: WhatsApp opens the existing authenticated tools, not an arbitrary redirect.
const CLIENT_SPACE_NEXT = /^\/\?espace=1#(home|create|manage|secure|grow|documents|settings|support)$/;

export const isSafeNext = (n: string | null | undefined): n is string =>
  typeof n === 'string' && (SAFE_NEXT.includes(n) || CLIENT_SPACE_NEXT.test(n) || /^\/partenaires\?profession=[a-z_]{2,30}(&pays=[a-z]{2})?$/.test(n) || /^\/(lot|reprise|remise|confier)\/[A-Za-z0-9_-]{20,80}$/.test(n) || /^\/transition\?etape=[1-7]$/.test(n));

/** Kept so the journey resumes even when the confirmation link of the sign-up e-mail lands on the home page. */
// Storage is resolved inside the try: reading `localStorage` itself throws when the browser denies access.
export function rememberNext(n: string | null | undefined, store?: Pick<Storage, 'setItem'>, now = Date.now()): void {
  if (isSafeNext(n)) { try { (store ?? localStorage).setItem(KEY, JSON.stringify({ n, at: now })); } catch { /* storage unavailable */ } }
}

/** Reads and clears the remembered destination; expired or unsafe values are ignored. */
export function takeRememberedNext(given?: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): string | null {
  try {
    const store = given ?? localStorage;
    const raw = store.getItem(KEY); if (!raw) return null;
    store.removeItem(KEY);
    const v = JSON.parse(raw) as { n?: unknown; at?: unknown };
    return typeof v.at === 'number' && now - v.at <= MAX_AGE_MS && typeof v.n === 'string' && isSafeNext(v.n) ? v.n : null;
  } catch { return null; }
}

export const clearRememberedNext = (store?: Pick<Storage, 'removeItem'>): void => { try { (store ?? localStorage).removeItem(KEY); } catch { /* storage unavailable */ } };
