// CinetPay (second Mobile Money provider, beside JoonaPay). Browser-safe pure rules shared by the server and tests.
// Choix d'Olivier (18 nov. 2026) : préparé à côté de JoonaPay, éteint tant que les clés ne sont pas mises et testées.
// Amounts always come from the server price list / database; CinetPay answers are re-checked before any change.

export const CINETPAY_API = 'https://api-checkout.cinetpay.com/v2';

/** CinetPay accepts XOF amounts that are positive multiples of 5. */
export const cinetpayAmountOk = (amount: number) => Number.isSafeInteger(amount) && amount >= 100 && amount % 5 === 0;

/** CinetPay refuses some special characters in the description: keep plain letters, digits, spaces and hyphens. */
export function cinetpayDescription(label: string): string {
  return label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'SANKOFA ONE';
}

export type CinetpayCheck = { code?: string; message?: string; data?: { amount?: string | number; currency?: string; status?: string } };

/** Map a re-fetched CinetPay transaction to our status; PAID only when accepted in XOF for the expected amount. */
export function cinetpayStatus(c: CinetpayCheck | null, expectedAmount: number): 'PAID' | 'FAILED' | 'PENDING' {
  if (!c) return 'PENDING';
  const s = String(c.data?.status ?? '').toUpperCase();
  if (c.code === '00' && s === 'ACCEPTED' && Number(c.data?.amount) === expectedAmount && c.data?.currency === 'XOF') return 'PAID';
  if (s === 'REFUSED' || c.code === '627' || /TRANSACTION_CANCEL/i.test(String(c.message ?? ''))) return 'FAILED';
  return 'PENDING';
}

/** Fields concatenated, in this order, to compute the x-token HMAC of a CinetPay notification (official documentation). */
export const CINETPAY_HMAC_FIELDS = ['cpm_site_id', 'cpm_trans_id', 'cpm_trans_date', 'cpm_amount', 'cpm_currency', 'signature', 'payment_method', 'cel_phone_num', 'cpm_phone_prefixe', 'cpm_language', 'cpm_version', 'cpm_payment_config', 'cpm_page_action', 'cpm_custom', 'cpm_designation', 'cpm_error_message'] as const;
export const cinetpayHmacData = (form: Record<string, string | undefined>) => CINETPAY_HMAC_FIELDS.map(f => form[f] ?? '').join('');

export type ProviderId = 'wave' | 'cinetpay' | 'joonapay';
/**
 * Which provider opens the checkout. CinetPay only when its keys are set AND (its switch is on, or the payer is an
 * administrator testing it) AND the amount is accepted; otherwise JoonaPay when ready; otherwise none.
 */
export function pickProvider(p: { cinetpayReady: boolean; cinetpaySwitch: boolean; isAdmin: boolean; joonapayReady: boolean; amount?: number; waveReady?: boolean; waveSwitch?: boolean }): ProviderId | null {
  // Wave Business first when its keys are set AND (switch on, or administrator test) AND the amount is accepted.
  if (p.waveReady && (p.waveSwitch || p.isAdmin) && (p.amount === undefined || (Number.isSafeInteger(p.amount) && p.amount >= 100))) return 'wave';
  const cinetpayAllowed = p.cinetpayReady && (p.cinetpaySwitch || p.isAdmin) && (p.amount === undefined || cinetpayAmountOk(p.amount));
  if (cinetpayAllowed) return 'cinetpay';
  if (p.joonapayReady) return 'joonapay';
  return null;
}

/** CinetPay error codes meaning the API key or site ID were refused (keys to re-copy from the merchant account). */
export const CINETPAY_AUTH_CODES = ['608', '609', '613'];

/** CinetPay hosts the relay may forward to (essai v1, production v1, current v2 checkout). */
export const CINETPAY_RELAY_HOSTS = ['api.cinetpay.net', 'api.cinetpay.co', 'api-checkout.cinetpay.com'] as const;
/**
 * Where a CinetPay call goes. CinetPay only accepts one fixed IP, so when both relay secrets are set every
 * CinetPay call goes through the owner's fixed-IP relay; without both, calls go direct (and CinetPay refuses them).
 */
export function cinetpayRoute(url: string, env: Record<string, string | undefined>): { url: string; headers: Record<string, string> } | null {
  const target = new URL(url);
  if (target.protocol !== 'https:' || !(CINETPAY_RELAY_HOSTS as readonly string[]).includes(target.hostname)) return null;
  const relay = env['CINETPAY_RELAY_URL']?.trim(), token = env['CINETPAY_RELAY_TOKEN']?.trim();
  if (!relay || !token) return { url, headers: {} };
  const base = new URL(relay);
  if (base.protocol !== 'https:' || token.length < 32) return null;
  return { url: `${base.origin}${target.pathname}${target.search}`, headers: { 'X-Relay-Token': token, 'X-Relay-Host': target.hostname } };
}
