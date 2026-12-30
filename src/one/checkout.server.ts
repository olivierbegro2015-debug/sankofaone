// Opens the hosted checkout for an already reserved payment, with Wave Business, JoonaPay or CinetPay (rules in cinetpay.ts pickProvider).
// The amount and transaction come from the database reservation; the browser never sends them.
import { pickProvider } from './cinetpay';

type Db = { from: (t: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };
type UserDb = { rpc: (fn: string, args: Record<string, unknown>) => any };

export const NO_PROVIDER_MESSAGE = 'Le paiement Mobile Money sera activé dès la configuration du compte de paiement.';

/** Provider readiness for this caller (keys present, CinetPay switch, administrator test). No key value is read out. */
export async function checkoutReadiness(admin: Db, user: UserDb, userId: string) {
  const [{ joonapayCollectionConfig }, { cinetpayConfig }, { switchOn }] = await Promise.all([import('./joonapay.server'), import('./cinetpay.server'), import('./switches.server')]);
  // v1 sandbox is isolated from real checkout and business entitlement writes.
  const cinetpayReady = process.env['CINETPAY_ENVIRONMENT'] !== 'sandbox' && Boolean(cinetpayConfig());
  const cinetpaySwitch = cinetpayReady ? await switchOn(admin as never, 'cinetpay_payments') : false;
  const { waveConfig } = await import('./wave.server');
  const waveReady = Boolean(waveConfig());
  const waveSwitch = waveReady ? await switchOn(admin as never, 'wave_payments') : false;
  let isAdmin = false;
  if ((cinetpayReady && !cinetpaySwitch) || (waveReady && !waveSwitch)) {
    // Role checked with the caller's own session (never with the service client).
    const { data } = await user.rpc('has_role', { _user_id: userId, _role: 'admin' });
    isAdmin = data === true;
  }
  return { joonapayReady: Boolean(joonapayCollectionConfig()), cinetpayReady, cinetpaySwitch, waveReady, waveSwitch, isAdmin };
}
export type Readiness = Awaited<ReturnType<typeof checkoutReadiness>>;
export const anyProvider = (r: Readiness) => pickProvider(r) !== null;

/** Hash appended to the return page so the client lands back on the right screen. */
export type ReturnHash = '' | '#support' | '#documents' | '#settings';

/**
 * An already reserved payment: its link if one was opened; otherwise the checkout is opened again for the SAME
 * transaction (same Wave Idempotency-Key, same merchant reference), never a second reservation.
 */
export async function reopenCheckout(db: Db, r: Readiness, p: { transactionId: string; label: string; base: string; hash: ReturnHash }): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const { REPLAY_MESSAGE, replayDecision } = await import('./paymentRequest');
  const { data: row, error } = await db.from('payments').select('status, amount, provider_payload').eq('transaction_id', p.transactionId).maybeSingle();
  // A failed read never prepares anything: the client retries.
  if (error || !row) return { ok: false, message: REPLAY_MESSAGE.pending };
  const d = replayDecision(row as never);
  if (d.kind === 'link') return { ok: true, url: d.url };
  if (d.kind !== 'pending') return { ok: false, message: REPLAY_MESSAGE[d.kind === 'new' ? 'pending' : d.kind] };
  const amount = Number((row as { amount?: number }).amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false, message: 'Paiement impossible pour le moment.' };
  return openCheckout(db, r, { ...p, amount });
}

export async function openCheckout(db: Db, r: Readiness, p: { transactionId: string; amount: number; label: string; base: string; hash: ReturnHash }): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const provider = pickProvider({ ...r, amount: p.amount });
  if (provider === 'wave') {
    const { waveConfig, waveInit, rememberWaveReference } = await import('./wave.server');
    const cfg = waveConfig();
    if (!cfg) return { ok: false, message: NO_PROVIDER_MESSAGE };
    const init = await waveInit(cfg, p);
    if (!init) return { ok: false, message: 'Le service de paiement n’a pas répondu. Réessaie.' };
    await rememberWaveReference(db, p.transactionId, init);
    return { ok: true, url: init.url };
  }
  if (provider === 'cinetpay') {
    const { cinetpayConfig, cinetpayInit, rememberCinetpayReference } = await import('./cinetpay.server');
    if (process.env['CINETPAY_ENVIRONMENT'] === 'sandbox') return { ok: false, message: 'Les essais CinetPay restent réservés à l’administration.' };
    const cfg = cinetpayConfig();
    if (!cfg) return { ok: false, message: NO_PROVIDER_MESSAGE };
    const init = await cinetpayInit(cfg, p);
    if (!init) return { ok: false, message: 'Le service de paiement n’a pas répondu. Réessaie.' };
    await rememberCinetpayReference(db, p.transactionId, init);
    return { ok: true, url: init.url };
  }
  if (provider === 'joonapay') {
    const { joonapayCollectionConfig, rememberJoonapayReference } = await import('./joonapay.server');
    const cfg = joonapayCollectionConfig();
    if (!cfg) return { ok: false, message: NO_PROVIDER_MESSAGE };
    const due = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const country = process.env['JOONAPAY_COUNTRY_UUID'];
    // PER-11 : un service qui ne répond pas ne doit pas laisser le client attendre sans message.
    const res = await fetch(`${cfg.base}/payments`, {
      method: 'POST', headers: cfg.headers, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ amount: p.amount, currency: 'XOF', ...(country ? { country_uuid: country } : {}), due_date: due, description: p.label, merchant_transaction_id: p.transactionId, webhook_url: `${p.base}/api/public/joonapay-webhook`, success_url: `${p.base}/?paiement=${p.transactionId}${p.hash}`, cancel_url: `${p.base}/?paiement=annule${p.hash}`, failure_url: `${p.base}/?paiement=echec${p.hash}` }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null) as { data?: { payment_link?: string; payment_request?: { payment_link?: string } } } | null;
    const url = body?.data?.payment_link ?? body?.data?.payment_request?.payment_link;
    if (!res?.ok || !url || !url.startsWith('https://')) { console.error('joonapay init', res?.status); return { ok: false, message: 'Le service de paiement n’a pas répondu. Réessaie.' }; }
    await rememberJoonapayReference(db, p.transactionId, body);
    return { ok: true, url };
  }
  return { ok: false, message: NO_PROVIDER_MESSAGE };
}
