// Wave Business (Checkout API, docs.wave.com). Browser-safe pure rules shared by the server and tests.
// Préparé à la demande d'Olivier (7 déc. 2026) : éteint tant que les clés ne sont pas mises et l'interrupteur « wave_payments » fermé.
// Amounts come from the database reservation only; Wave answers are re-fetched before any status change.

export const WAVE_API = 'https://api.wave.com/v1';

/** Wave XOF amounts: positive whole francs. */
export const waveAmountOk = (amount: number) => Number.isSafeInteger(amount) && amount >= 100;

export type WaveSession = { id?: string; amount?: string | number; currency?: string; client_reference?: string; payment_status?: string; checkout_status?: string; wave_launch_url?: string };

/** PAID only when Wave says succeeded, in XOF, for exactly the reserved amount. */
export function waveStatus(s: WaveSession | null, expectedAmount: number): 'PAID' | 'FAILED' | 'PENDING' {
  if (!s) return 'PENDING';
  const pay = String(s.payment_status ?? '').toLowerCase();
  // Cahier du 30 déc. : paiement réussi ET session terminée, en francs CFA, au montant réservé.
  if (pay === 'succeeded' && String(s.checkout_status ?? '').toLowerCase() === 'complete' && s.currency === 'XOF' && Number(s.amount) === expectedAmount) return 'PAID';
  if (pay === 'cancelled' || String(s.checkout_status ?? '').toLowerCase() === 'expired') return 'FAILED';
  return 'PENDING';
}

/** A successful payment whose amount or currency differs from the reservation: never delivered, shown to the team. */
export const waveMismatch = (s: WaveSession | null, expectedAmount: number) => String(s?.payment_status ?? '').toLowerCase() === 'succeeded' && (s?.currency !== 'XOF' || Number(s?.amount) !== expectedAmount);

/** Parses "Wave-Signature: t=<unix>,v1=<hex>[,v1=...]". */
export function parseWaveSignature(header: string | null): { t: string; v1: string[] } | null {
  if (!header) return null;
  let t = ''; const v1: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.trim().split('=');
    if (k === 't' && v && /^\d{1,12}$/.test(v)) t = v;
    if (k === 'v1' && v && /^[0-9a-f]{64}$/i.test(v)) v1.push(v.toLowerCase());
  }
  return t && v1.length ? { t, v1 } : null;
}

/** Signature freshness window (5 minutes) against replay. */
export const waveTimestampFresh = (t: string, nowMs = Date.now()) => Math.abs(nowMs / 1000 - Number(t)) <= 300;
