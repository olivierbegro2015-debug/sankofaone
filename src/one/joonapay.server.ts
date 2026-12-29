import { finalizeSankofaPayment } from './paymentFinalize.server';
// JoonaPay helpers (server only). Keys come from env; never trust webhook bodies for status/amount.
const enc = new TextEncoder();

/**
 * Collections routes live under /collections/v1 (official docs). A bare host (https://api.joonapay.com or the sandbox
 * host) gets that prefix; a base that already carries a path is kept as configured.
 */
export function joonapayCollectionsBase(base: string) {
  const trimmed = base.trim().replace(/\/+$/, '');
  try { return new URL(trimmed).pathname.replace(/\/+$/, '') === '' ? `${trimmed}/collections/v1` : trimmed; } catch { return trimmed; }
}

/** Official health check GET /misc: 200 = keys + IP allowlist OK; 403 = valid key but server IP not allowlisted. */
export async function joonapayHealth(fetcher: typeof fetch = fetch) {
  const cfg = joonapayConfig();
  if (!cfg) return { ok: false as const, status: 0, requestId: null as string | null };
  const res = await fetcher(`${cfg.base}/misc`, { headers: cfg.headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res) return { ok: false as const, status: -1, requestId: null };
  const body = await res.json().catch(() => null) as { success?: boolean; metadata?: { request_id?: string } } | null;
  const requestId = typeof body?.metadata?.request_id === 'string' ? body.metadata.request_id.slice(0, 64) : null;
  return { ok: res.ok && body?.success !== false, status: res.status, requestId };
}

export function joonapayConfig() {
  const base = process.env['JOONAPAY_BASE_URL'];
  const client = process.env['JOONAPAY_CLIENT_KEY'];
  const secret = process.env['JOONAPAY_SECRET_KEY'];
  if (!base || !client || !secret || !base.startsWith('https://')) return null;
  return { base: joonapayCollectionsBase(base), headers: { 'X-Client-Key': client, 'X-Private-Key': secret, 'Content-Type': 'application/json', Accept: 'application/json' } };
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

/** JoonaPay payment uuid returned at creation (kept server-side so pending payments can be re-checked later). */
export function joonapayUuid(body: unknown): string | null {
  const b = body as { data?: { uuid?: unknown; payment_request?: { uuid?: unknown } } } | null;
  const id = String(b?.data?.payment_request?.uuid ?? b?.data?.uuid ?? '');
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

type Db = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

/** Référence de paiement Sankofa : « SNK » + chiffres (anciennes) ou « SNK » + 28 hexadécimaux majuscules (une par tentative). */
export const isSankofaTransaction = (tx: string) => /^SNK(?:\d+|[0-9A-F]{28})$/.test(tx);

/**
 * Re-fetches one payment from JoonaPay and applies it through finalize_sankofa_payment (amount, currency and
 * status from JoonaPay only). Shared by the webhook and the reconciliation job.
 */
export async function applyJoonapayPayment(db: Db, cfg: NonNullable<ReturnType<typeof joonapayConfig>>, uuid: string, fetcher: typeof fetch = fetch) {
  const check = await fetcher(`${cfg.base}/payments/${uuid}`, { headers: cfg.headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!check) return 'CHECK_FAILED' as const;
  const fresh = await check.json().catch(() => null) as { data?: JoonaPayment & { payment_request?: JoonaPayment } } | null;
  const p = fresh?.data?.payment_request ?? fresh?.data;
  if (!check.ok || !p) return 'CHECK_FAILED' as const;
  const tx = String(p.merchant_transaction_id ?? '');
  // Lot A (P0) : références par tentative « SNK » + 28 hexadécimaux (paymentRequest.ts) et anciennes références numériques.
  if (!isSankofaTransaction(tx)) return 'IGNORED' as const;
  const { data: payment, error: readError } = await db.from('payments').select('amount').eq('transaction_id', tx).maybeSingle();
  if (readError) return 'PERSISTENCE_FAILED' as const;
  if (!payment) return 'IGNORED' as const;
  const status = joonapayStatus(p, payment.amount);
  if (status === 'PENDING') return 'PENDING' as const;
  const { error } = await finalizeSankofaPayment(db, { p_transaction: tx, p_status: status, p_amount: Number(p.paid_amount ?? p.amount) || 0, p_currency: p.currency ?? '', p_payload: p as never });
  if (error) { console.error('payment finalization failed', error.code); return 'PERSISTENCE_FAILED' as const; }
  return status;
}

/**
 * V6.0 P1 : rapprochement des paiements restés en attente (créés il y a 10 min à 7 jours) : chacun est revérifié chez
 * JoonaPay ; seul un statut confirmé par JoonaPay change la base. Null quand les clés JoonaPay manquent.
 */
export async function reconcilePendingPayments(db: Db, fetcher: typeof fetch = fetch, nowMs = Date.now()) {
  const cfg = joonapayConfig();
  if (!cfg) return null;
  const { data, error } = await db.from('payments').select('transaction_id, provider_payload, created_at').eq('status', 'PENDING')
    .gte('created_at', new Date(nowMs - 7 * 864e5).toISOString()).lte('created_at', new Date(nowMs - 10 * 60_000).toISOString()).order('created_at', { ascending: true }).limit(500);
  if (error) throw new Error(error.message);
  const out = { checked: 0, paid: 0, failed: 0, stillPending: 0, withoutReference: 0, errors: 0 };
  // V6.2 : les paiements sans référence JoonaPay sont comptés à part et ne prennent plus la place des autres ;
  // au-delà de 50 à revérifier, la fenêtre tourne à chaque passage pour que chacun soit revérifié à son tour.
  const rows = (data ?? []) as { provider_payload?: { joonapay_uuid?: string } | null }[];
  const usable = rows.filter(r => { const u = r.provider_payload?.joonapay_uuid; return Boolean(u && /^[0-9a-f-]{36}$/i.test(u)); });
  out.withoutReference = rows.length - usable.length;
  const start = usable.length > 50 ? (Math.floor(nowMs / 600_000) * 50) % usable.length : 0;
  const batch = usable.length > 50 ? [...usable.slice(start), ...usable.slice(0, start)].slice(0, 50) : usable;
  for (const row of batch) {
    const uuid = row.provider_payload?.joonapay_uuid;
    if (!uuid) continue;
    out.checked++;
    const r = await applyJoonapayPayment(db, cfg, uuid, fetcher);
    if (r === 'PAID') out.paid++; else if (r === 'FAILED') out.failed++; else if (r === 'PENDING' || r === 'IGNORED') out.stillPending++; else out.errors++;
  }
  return out;
}

/** Stores the JoonaPay uuid (and real provider) on the still-pending payment; never fails the payment start. */
export async function rememberJoonapayReference(db: Db, transactionId: string, body: unknown) {
  const uuid = joonapayUuid(body);
  if (!uuid) return;
  // The checkout link is kept so the same checkout request can be resumed without a second payment (V6.3 F06).
  const d = (body as { data?: { payment_link?: unknown; payment_request?: { payment_link?: unknown } } } | null)?.data;
  const link = d?.payment_link ?? d?.payment_request?.payment_link;
  const payload = typeof link === 'string' && link.startsWith('https://') ? { joonapay_uuid: uuid, payment_link: link } : { joonapay_uuid: uuid };
  const { error } = await db.from('payments').update({ provider: 'joonapay', provider_payload: payload }).eq('transaction_id', transactionId).eq('status', 'PENDING');
  if (error) console.error('joonapay reference', error.code ?? error.message);
}
