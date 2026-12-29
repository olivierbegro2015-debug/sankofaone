// CinetPay helpers (server only). Keys come from env and never leave the server; never trust notification bodies.
import { finalizeSankofaPayment } from './paymentFinalize.server';
import { CINETPAY_API, CINETPAY_AUTH_CODES, cinetpayRoute, cinetpayAmountOk, cinetpayDescription, cinetpayHmacData, cinetpayStatus, type CinetpayCheck } from './cinetpay';
import { isSankofaTransaction } from './joonapay.server';

const enc = new TextEncoder();
type Db = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

export function cinetpayConfig(env: Record<string, string | undefined> = process.env) {
  // Never send v1 sandbox credentials to the legacy production v2 API.
  if (env['CINETPAY_ENVIRONMENT'] === 'sandbox' || env['CINETPAY_API_PASSWORD'] || /^sk_(test|live)_/.test(env['CINETPAY_API_KEY'] ?? '')) return null;
  // Owner confirmed this legacy-named secret contains a CinetPay key, not a Stripe credential.
  const apikey = env['CINETPAY_API_KEY'] || env['STRIPE_TEST_API_KEY'], siteId = env['CINETPAY_SITE_ID'], secret = env['CINETPAY_SECRET_KEY'];
  // The secret key signs notifications: without it a payment could never be confirmed, so nothing starts.
  if (!apikey || !siteId || !secret || !/^[0-9]{1,20}$/.test(siteId.trim())) return null;
  return { apikey: apikey.trim(), siteId: siteId.trim(), secret };
}
export type CinetpayConfig = NonNullable<ReturnType<typeof cinetpayConfig>>;

async function post(path: string, body: unknown, fetcher: typeof fetch) {
  const route = cinetpayRoute(`${CINETPAY_API}${path}`, process.env);
  if (!route) return { status: -1, json: null as Record<string, unknown> | null };
  const res = await fetcher(route.url, { method: 'POST', headers: { ...route.headers, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res) return { status: -1, json: null as Record<string, unknown> | null };
  return { status: res.status, json: await res.json().catch(() => null) as Record<string, unknown> | null };
}

/** Opens a CinetPay checkout (Mobile Money); returns the hosted payment page, or null. */
export async function cinetpayInit(cfg: CinetpayConfig, p: { transactionId: string; amount: number; label: string; base: string; hash?: string }, fetcher: typeof fetch = fetch) {
  if (!cinetpayAmountOk(p.amount) || !isSankofaTransaction(p.transactionId)) return null;
  const r = await post('/payment', {
    apikey: cfg.apikey, site_id: cfg.siteId, transaction_id: p.transactionId, amount: p.amount, currency: 'XOF',
    description: cinetpayDescription(p.label), channels: 'MOBILE_MONEY', lang: 'fr',
    notify_url: `${p.base}/api/public/cinetpay-webhook`, return_url: `${p.base}/api/public/cinetpay-return?tx=${p.transactionId}${p.hash === '#support' ? '&h=support' : p.hash === '#documents' ? '&h=documents' : p.hash === '#settings' ? '&h=settings' : ''}`,
  }, fetcher);
  const data = (r.json?.['data'] ?? null) as { payment_url?: unknown; payment_token?: unknown } | null;
  const url = typeof data?.payment_url === 'string' && data.payment_url.startsWith('https://') ? data.payment_url : null;
  if (r.status < 200 || r.status > 299 || String(r.json?.['code']) !== '201' || !url) { console.error('cinetpay init', r.status, String(r.json?.['code'] ?? '')); return null; }
  return { url, token: typeof data?.payment_token === 'string' ? data.payment_token.slice(0, 200) : null };
}

export async function cinetpayCheck(cfg: CinetpayConfig, transactionId: string, fetcher: typeof fetch = fetch): Promise<CinetpayCheck | null> {
  const r = await post('/payment/check', { apikey: cfg.apikey, site_id: cfg.siteId, transaction_id: transactionId }, fetcher);
  return r.json ? (r.json as CinetpayCheck) : null;
}

/**
 * Real key test: asks CinetPay about a transaction that does not exist. A refused key/site answers an auth error code;
 * any other CinetPay answer means the keys were accepted. Never returns key values.
 */
export async function cinetpayHealth(fetcher: typeof fetch = fetch) {
  const cfg = cinetpayConfig();
  if (!cfg) return { ok: false as const, code: 'MISSING' };
  const c = await cinetpayCheck(cfg, `SNK${'0'.repeat(28)}`, fetcher);
  if (!c || typeof c.code !== 'string') return { ok: false as const, code: 'NO_ANSWER' };
  return CINETPAY_AUTH_CODES.includes(c.code) ? { ok: false as const, code: c.code } : { ok: true as const, code: c.code };
}

/** Constant-time check of the x-token header = hex(HMAC-SHA256(secret key, concatenated notification fields)). */
export async function verifyCinetpayToken(form: Record<string, string | undefined>, header: string | null, secret: string) {
  if (!header) return false;
  const given = header.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(given)) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(cinetpayHmacData(form))));
  const expected = Array.from(sig, b => b.toString(16).padStart(2, '0')).join('');
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** Re-checks one transaction at CinetPay and applies it through finalize_sankofa_payment (amount/status from CinetPay only). */
export async function applyCinetpayPayment(db: Db, cfg: CinetpayConfig, transactionId: string, fetcher: typeof fetch = fetch) {
  if (!isSankofaTransaction(transactionId)) return 'IGNORED' as const;
  const { data: payment, error: readError } = await db.from('payments').select('amount, provider').eq('transaction_id', transactionId).maybeSingle();
  if (readError) return 'PERSISTENCE_FAILED' as const;
  if (!payment || payment.provider !== 'cinetpay') return 'IGNORED' as const;
  const c = await cinetpayCheck(cfg, transactionId, fetcher);
  if (!c) return 'CHECK_FAILED' as const;
  const status = cinetpayStatus(c, payment.amount);
  if (status === 'PENDING') return 'PENDING' as const;
  const { error } = await finalizeSankofaPayment(db, { p_transaction: transactionId, p_status: status, p_amount: Number(c.data?.amount) || 0, p_currency: c.data?.currency ?? '', p_payload: { provider: 'cinetpay', code: c.code ?? null, status: c.data?.status ?? null } as never });
  if (error) { console.error('payment finalization failed', error.code); return 'PERSISTENCE_FAILED' as const; }
  return status;
}

/** Keeps the CinetPay page on the still-pending payment so the same request can be resumed without a second payment. */
export async function rememberCinetpayReference(db: Db, transactionId: string, init: { url: string; token: string | null }) {
  const { error } = await db.from('payments').update({ provider: 'cinetpay', provider_payload: { payment_link: init.url, ...(init.token ? { cinetpay_token: init.token } : {}) } }).eq('transaction_id', transactionId).eq('status', 'PENDING');
  if (error) console.error('cinetpay reference', error.code ?? error.message);
}

/** Re-checks CinetPay payments still pending (10 min to 7 days old); only a status confirmed by CinetPay changes the base. */
export async function reconcileCinetpayPending(db: Db, fetcher: typeof fetch = fetch, nowMs = Date.now()) {
  const cfg = cinetpayConfig();
  if (!cfg) return null;
  const { data, error } = await db.from('payments').select('transaction_id').eq('status', 'PENDING').eq('provider', 'cinetpay')
    .gte('created_at', new Date(nowMs - 7 * 864e5).toISOString()).lte('created_at', new Date(nowMs - 10 * 60_000).toISOString()).order('created_at', { ascending: true }).limit(50);
  if (error) throw new Error(error.message);
  const out = { checked: 0, paid: 0, failed: 0, stillPending: 0, errors: 0 };
  for (const row of (data ?? []) as { transaction_id: string }[]) {
    out.checked++;
    const r = await applyCinetpayPayment(db, cfg, row.transaction_id, fetcher);
    if (r === 'PAID') out.paid++; else if (r === 'FAILED') out.failed++; else if (r === 'PENDING' || r === 'IGNORED') out.stillPending++; else out.errors++;
  }
  return out;
}
