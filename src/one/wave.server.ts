// Wave Business server helpers: config from secrets, signature check, session creation, re-fetch then finalization.
import { WAVE_API, parseWaveSignature, waveStatus, waveTimestampFresh, type WaveSession } from './wave';
import { isSankofaTransaction } from './joonapay.server';

type Db = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

/** Both secrets are required: no checkout without a way to verify Wave's confirmations. */
export function waveConfig(env: Record<string, string | undefined> = process.env) {
  const key = env['WAVE_API_KEY']?.trim(), secret = env['WAVE_WEBHOOK_SECRET']?.trim();
  if (!key || !secret) return null;
  return { key, secret, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } };
}

async function hmacHex(secret: string, data: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data)));
  return Array.from(sig, b => b.toString(16).padStart(2, '0')).join('');
}
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** HMAC-SHA256(secret, timestamp + raw body), compared in constant time, timestamp within 5 minutes. */
export async function verifyWaveSignature(raw: string, header: string | null, secret: string, nowMs = Date.now()) {
  const p = parseWaveSignature(header);
  if (!p || !waveTimestampFresh(p.t, nowMs)) return false;
  const expected = await hmacHex(secret, p.t + raw);
  return p.v1.some(v => same(v, expected));
}

export async function waveInit(cfg: NonNullable<ReturnType<typeof waveConfig>>, p: { transactionId: string; amount: number; base: string; hash: string }, fetcher: typeof fetch = fetch) {
  const res = await fetcher(`${WAVE_API}/checkout/sessions`, {
    method: 'POST', headers: { ...cfg.headers, 'Idempotency-Key': p.transactionId }, signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ amount: String(p.amount), currency: 'XOF', client_reference: p.transactionId, success_url: `${p.base}/?paiement=${p.transactionId}${p.hash}`, error_url: `${p.base}/?paiement=echec${p.hash}` }),
  }).catch(() => null);
  const body = await res?.json().catch(() => null) as WaveSession | null;
  if (!res?.ok || !body?.id || !body.wave_launch_url?.startsWith('https://')) { console.error('wave init', res?.status); return null; }
  return { id: body.id, url: body.wave_launch_url };
}

export async function rememberWaveReference(db: Db, transactionId: string, init: { id: string; url: string }) {
  const { error } = await db.from('payments').update({ provider: 'wave', provider_payload: { wave_session_id: init.id, payment_link: init.url } }).eq('transaction_id', transactionId).eq('status', 'PENDING');
  if (error) console.error('wave reference', error.code ?? error.message);
}

/** Re-fetches the checkout session from Wave and finalizes with Wave's amount/currency/status only. */
export async function applyWavePayment(db: Db, cfg: NonNullable<ReturnType<typeof waveConfig>>, sessionId: string, fetcher: typeof fetch = fetch) {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(sessionId)) return 'IGNORED' as const;
  const check = await fetcher(`${WAVE_API}/checkout/sessions/${sessionId}`, { headers: cfg.headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const s = await check?.json().catch(() => null) as WaveSession | null;
  if (!check?.ok || !s) return 'CHECK_FAILED' as const;
  const tx = String(s.client_reference ?? '');
  if (!isSankofaTransaction(tx)) return 'IGNORED' as const;
  const { data: payment, error: readError } = await db.from('payments').select('amount').eq('transaction_id', tx).maybeSingle();
  if (readError) return 'PERSISTENCE_FAILED' as const;
  if (!payment) return 'IGNORED' as const;
  const status = waveStatus(s, payment.amount);
  if (status === 'PENDING') return 'PENDING' as const;
  const { error } = await db.rpc('finalize_sankofa_payment', { p_transaction: tx, p_status: status, p_amount: Number(s.amount) || 0, p_currency: s.currency ?? '', p_payload: s as never });
  if (error) { console.error('payment finalization failed', error.code); return 'PERSISTENCE_FAILED' as const; }
  return status;
}
