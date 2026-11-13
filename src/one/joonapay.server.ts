// JoonaPay helpers (server only). Keys come from env; never trust webhook bodies for status/amount.
const enc = new TextEncoder();

export function joonapayConfig() {
  const base = process.env['JOONAPAY_BASE_URL'];
  const client = process.env['JOONAPAY_CLIENT_KEY'];
  const secret = process.env['JOONAPAY_SECRET_KEY'];
  if (!base || !client || !secret || !base.startsWith('https://')) return null;
  return { base: base.replace(/\/$/, ''), headers: { 'X-Client-Key': client, 'X-Private-Key': secret, 'Content-Type': 'application/json', Accept: 'application/json' } };
}

/**
 * A payment may only start when its confirmation can come back: API keys + webhook secret.
 * Without the secret the webhook answers 503 and a client could pay without the purchase ever being unlocked.
 */
export function joonapayCollectionConfig(env: Record<string, string | undefined> = process.env) {
  if (!env['JOONAPAY_WEBHOOK_SECRET']) return null;
  return joonapayConfig();
}

/** Constant-time check of X-Webhook-Signature = hex(HMAC-SHA256(secret, rawBody)), optional "sha256=" prefix. */
export async function verifyJoonapaySignature(rawBody: string, header: string | null, secret: string) {
  if (!header) return false;
  const given = header.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(given)) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(rawBody)));
  const expected = Array.from(sig, b => b.toString(16).padStart(2, '0')).join('');
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

export type JoonaPayment = { uuid?: string; merchant_transaction_id?: string; amount?: number; paid_amount?: number; currency?: string; status?: string; payment_status?: string };

/** Map a re-fetched JoonaPay payment to our status; PAID only when fully paid in XOF for the expected amount. */
export function joonapayStatus(p: JoonaPayment, expectedAmount: number): 'PAID' | 'FAILED' | 'PENDING' {
  if (p.payment_status === 'PAID' && Number(p.paid_amount ?? p.amount) === expectedAmount && p.currency === 'XOF') return 'PAID';
  if (['FAILED', 'CANCELLED', 'EXPIRED'].includes(String(p.status))) return 'FAILED';
  return 'PENDING';
}
