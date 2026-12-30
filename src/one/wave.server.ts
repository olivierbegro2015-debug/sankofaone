// Wave Business server helpers: config from secrets, signature check, session creation, re-fetch then finalization.
import { finalizeSankofaPayment } from './paymentFinalize.server';
import { WAVE_API, parseWaveSignature, waveMismatch, waveStatus, waveTimestampFresh, type WaveSession } from './wave';
import { isSankofaTransaction } from './joonapay.server';

type Db = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

/** Wave Business connection (Lovable connector gateway): the key stays in the connection, never in the project. */
export const WAVE_GATEWAY = 'https://connector-gateway.lovable.dev/udc_wave_business_payments/v1';

/**
 * The webhook secret is always required: no checkout without a way to verify Wave's confirmations.
 * Calls go through the linked Wave Business connection when it exists, otherwise directly with WAVE_API_KEY.
 */
export function waveConfig(env: Record<string, string | undefined> = process.env) {
  const secret = env['WAVE_WEBHOOK_SECRET']?.trim();
  if (!secret) return null;
  const gateway = env['LOVABLE_API_KEY']?.trim(), connection = env['UDC_WAVE_BUSINESS_PAYMENTS_API_KEY']?.trim();
  if (gateway && connection) {
    return { secret, signing: null, base: WAVE_GATEWAY, via: 'connection' as const, headers: { Authorization: `Bearer ${gateway}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json' } };
  }
  const key = env['WAVE_API_KEY']?.trim();
  if (!key) return null;
  // Some Wave API keys require signed requests (Wave answers 401 missing-signature otherwise): optional third secret.
  const signing = env['WAVE_SIGNING_SECRET']?.trim() || null;
  return { secret, signing, base: WAVE_API, via: 'key' as const, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } };
}

async function hmacHex(secret: string, data: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data)));
  return Array.from(sig, b => b.toString(16).padStart(2, '0')).join('');
}
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** Outgoing request headers: adds Wave-Signature (t=<unix>,v1=HMAC-SHA256(secret, t + body)) when a signing secret is set. */
export async function waveRequestHeaders(cfg: { headers: Record<string, string>; signing?: string | null }, body = '', nowMs = Date.now()): Promise<Record<string, string>> {
  if (!cfg.signing) return cfg.headers;
  const t = String(Math.floor(nowMs / 1000));
  return { ...cfg.headers, 'Wave-Signature': `t=${t},v1=${await hmacHex(cfg.signing, t + body)}` };
}

/** HMAC-SHA256(secret, timestamp + raw body), compared in constant time, timestamp within 5 minutes. */
export async function verifyWaveSignature(raw: string, header: string | null, secret: string, nowMs = Date.now()) {
  const p = parseWaveSignature(header);
  if (!p || !waveTimestampFresh(p.t, nowMs)) return false;
  const expected = await hmacHex(secret, p.t + raw);
  return p.v1.some(v => same(v, expected));
}

/**
 * Wave offers two webhook security modes: a signing secret (Wave-Signature HMAC) or a shared secret sent as
 * "Authorization: Bearer <secret>". Either one must match WAVE_WEBHOOK_SECRET; the session is re-fetched from Wave anyway.
 */
export async function verifyWaveWebhook(raw: string, headers: { get(name: string): string | null }, secret: string, nowMs = Date.now()) {
  if (await verifyWaveSignature(raw, headers.get('wave-signature'), secret, nowMs)) return true;
  const auth = headers.get('authorization')?.trim() ?? '';
  const m = /^Bearer\s+(\S{8,512})$/i.exec(auth);
  return Boolean(m?.[1] && same(m[1], secret));
}

export async function waveInit(cfg: NonNullable<ReturnType<typeof waveConfig>>, p: { transactionId: string; amount: number; base: string; hash: string }, fetcher: typeof fetch = fetch) {
  const payload = JSON.stringify({ amount: String(p.amount), currency: 'XOF', client_reference: p.transactionId, success_url: `${p.base}/?paiement=${p.transactionId}${p.hash}`, error_url: `${p.base}/?paiement=echec${p.hash}` });
  const res = await fetcher(`${cfg.base}/checkout/sessions`, {
    method: 'POST', headers: { ...(await waveRequestHeaders(cfg, payload)), 'Idempotency-Key': p.transactionId }, signal: AbortSignal.timeout(10000),
    body: payload,
  }).catch(() => null);
  const body = await res?.json().catch(() => null) as WaveSession | null;
  if (!res?.ok || !body?.id || !body.wave_launch_url?.startsWith('https://')) { console.error('wave init', cfg.via, res?.status, body && (body as { code?: string }).code); return null; }
  return { id: body.id, url: body.wave_launch_url };
}

export async function rememberWaveReference(db: Db, transactionId: string, init: { id: string; url: string }) {
  const { error } = await db.from('payments').update({ provider: 'wave', provider_payload: { wave_session_id: init.id, payment_link: init.url } }).eq('transaction_id', transactionId).eq('status', 'PENDING');
  if (!error) return;
  // One retry: without the session id the pending payment can only be confirmed by Wave's webhook.
  const retry = await db.from('payments').update({ provider: 'wave', provider_payload: { wave_session_id: init.id, payment_link: init.url } }).eq('transaction_id', transactionId).eq('status', 'PENDING');
  if (retry.error) console.error('wave reference', retry.error.code ?? retry.error.message);
}

/** Re-fetches the checkout session from Wave and finalizes with Wave's amount/currency/status only. */
export async function applyWavePayment(db: Db, cfg: NonNullable<ReturnType<typeof waveConfig>>, sessionId: string, fetcher: typeof fetch = fetch) {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(sessionId)) return 'IGNORED' as const;
  const check = await fetcher(`${cfg.base}/checkout/sessions/${sessionId}`, { headers: await waveRequestHeaders(cfg), signal: AbortSignal.timeout(8000) }).catch(() => null);
  const s = await check?.json().catch(() => null) as WaveSession | null;
  if (!check?.ok || !s) return 'CHECK_FAILED' as const;
  const tx = String(s.client_reference ?? '');
  if (!isSankofaTransaction(tx)) return 'IGNORED' as const;
  const { data: payment, error: readError } = await db.from('payments').select('amount').eq('transaction_id', tx).maybeSingle();
  if (readError) return 'PERSISTENCE_FAILED' as const;
  if (!payment) return 'IGNORED' as const;
  const status = waveStatus(s, payment.amount);
  if (status === 'PENDING') {
    if (waveMismatch(s, payment.amount)) {
      console.warn('wave amount mismatch', tx);
      const { alertStaffNow } = await import('./staffAlerts.server');
      await alertStaffNow(db as never, { key: `wave-mismatch:${tx}`, title: 'Paiement Wave à vérifier : montant différent', body: `${tx} · attendu ${payment.amount} XOF, reçu ${Number(s.amount) || 0} ${s.currency ?? ''}. Rien n’a été activé.`, country: null });
    }
    return 'PENDING' as const;
  }
  const { error } = await finalizeSankofaPayment(db, { p_transaction: tx, p_status: status, p_amount: Number(s.amount) || 0, p_currency: s.currency ?? '', p_payload: s as never });
  if (error) { console.error('payment finalization failed', error.code); return 'PERSISTENCE_FAILED' as const; }
  return status;
}

/** Wave closes a checkout session 30 minutes after creating it; older ones can no longer be paid, but may already have been. */
const SESSION_LIFE_MS = 35 * 60_000;
const MAX_UNRESOLVED = 100;

/**
 * One open Wave session per debt (FIN-01): before a new amount is reserved, every unresolved payment of the same
 * debt is re-read at Wave, whatever its age (a missed webhook may hide a success); sessions still payable are
 * expired first. PAID = the earlier one was in fact paid; UNKNOWN = Wave cannot say it is closed, so nothing
 * new is opened.
 */
export async function closeOpenWaveSessions(db: Db, cfg: NonNullable<ReturnType<typeof waveConfig>>, businessId: string, products: string[], fetcher: typeof fetch = fetch, nowMs = Date.now()): Promise<'CLEAR' | 'PAID' | 'UNKNOWN'> {
  const { data, error } = await db.from('payments').select('created_at, provider_payload').eq('business_id', businessId).eq('status', 'PENDING').eq('provider', 'wave')
    .in('product', products).order('created_at', { ascending: false }).limit(MAX_UNRESOLVED);
  if (error) return 'UNKNOWN';
  const rows = (data ?? []) as { created_at?: string; provider_payload?: { wave_session_id?: string } | null }[];
  for (const row of rows) {
    const sid = row.provider_payload?.wave_session_id;
    if (!sid || !/^[A-Za-z0-9_-]{4,80}$/.test(sid)) continue;
    // A refusal (already paid or expired) is settled by the re-read below, never by this answer.
    if (!(Date.parse(row.created_at ?? '') < nowMs - SESSION_LIFE_MS)) {
      await fetcher(`${cfg.base}/checkout/sessions/${sid}/expire`, { method: 'POST', headers: await waveRequestHeaders(cfg), signal: AbortSignal.timeout(8000) }).catch(() => null);
    }
    const r = await applyWavePayment(db, cfg, sid, fetcher);
    if (r === 'PAID') return 'PAID';
    if (r !== 'FAILED') return 'UNKNOWN';
  }
  // More unresolved rows than read here: the rest is not proven closed.
  return rows.length < MAX_UNRESOLVED ? 'CLEAR' : 'UNKNOWN';
}

/** Re-checks one pending Wave payment through its stored session id (owner refresh and reconciliation). */
export async function applyWaveTransaction(db: Db, cfg: NonNullable<ReturnType<typeof waveConfig>>, row: { transaction_id: string; provider_payload?: { wave_session_id?: string } | null }, fetcher: typeof fetch = fetch) {
  const sid = row.provider_payload?.wave_session_id;
  if (!sid) return 'NO_REFERENCE' as const;
  const r = await applyWavePayment(db, cfg, sid, fetcher);
  return r;
}

/** Re-checks Wave payments still pending (10 min to 7 days old) in case a webhook was missed; only Wave's answer changes the base. */
export async function reconcileWavePending(db: Db, fetcher: typeof fetch = fetch, nowMs = Date.now()) {
  const cfg = waveConfig();
  if (!cfg) return null;
  const { data, error } = await db.from('payments').select('transaction_id, provider_payload').eq('status', 'PENDING').eq('provider', 'wave')
    .gte('created_at', new Date(nowMs - 7 * 864e5).toISOString()).lte('created_at', new Date(nowMs - 10 * 60_000).toISOString()).order('created_at', { ascending: true }).limit(50);
  if (error) throw new Error(error.message);
  const out = { checked: 0, paid: 0, failed: 0, stillPending: 0, withoutReference: 0, errors: 0 };
  for (const row of (data ?? []) as { transaction_id: string; provider_payload?: { wave_session_id?: string } | null }[]) {
    const r = await applyWaveTransaction(db, cfg, row, fetcher);
    if (r === 'NO_REFERENCE') { out.withoutReference++; continue; }
    out.checked++;
    if (r === 'PAID') out.paid++; else if (r === 'FAILED') out.failed++; else if (r === 'PENDING' || r === 'IGNORED') out.stillPending++; else out.errors++;
  }
  return out;
}
