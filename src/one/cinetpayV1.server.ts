// CinetPay-owned SDK contract: github.com/cinetpay/cinetpay-js (authenticator,
// api/payment, types/payment, types/webhook). Sandbox only; no business writes.
import { CINETPAY_V1_SANDBOX, CINETPAY_V1_CHECKOUT, cinetpayV1Config } from './cinetpayV1';

type Config = NonNullable<ReturnType<typeof cinetpayV1Config>>;
type Json = Record<string, unknown>;
export type SandboxCustomer = { firstName: string; lastName: string; email: string };
export const CI_SANDBOX_METHODS = ['OM_CI', 'MTN_CI', 'MOOV_CI', 'WAVE_CI'] as const;

export class CinetpayV1Error extends Error {
  constructor(public readonly reason: 'MISSING' | 'NETWORK' | 'REFUSED' | 'INVALID_RESPONSE' | 'INVALID_INPUT' | 'RELAY_UNAUTHORIZED' | 'RELAY_FORBIDDEN' | 'UPSTREAM_UNREACHABLE' | 'IP_NOT_ALLOWED' | 'REDIRECT_REFUSED') {
    super(`CinetPay sandbox: ${reason}`);
  }
}

async function call(cfg: Config, path: string, method: 'GET' | 'POST', token: string | null, body: Json | null, fetcher: typeof fetch) {
  // Never use a configurable upstream, never fall back to direct API or production.
  let response: Response;
  try {
    response = await fetcher(`${cfg.relay}${path}`, {
      method,
      headers: {
        'X-Relay-Token': cfg.token, 'X-Relay-Host': new URL(CINETPAY_V1_SANDBOX).hostname,
        Accept: 'application/json', 'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: 'manual', signal: AbortSignal.timeout(15000),
    });
  } catch { throw new CinetpayV1Error('NETWORK'); }
  // Do not log provider bodies: they can contain tokens or customer information.
  if (response.status >= 300 && response.status < 400) throw new CinetpayV1Error('REDIRECT_REFUSED');
  const json: unknown = await response.json().catch(() => null);
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const data = json as Json;
    if (response.status === 401 && data['error'] === 'unauthorized') throw new CinetpayV1Error('RELAY_UNAUTHORIZED');
    if (response.status === 403 && data['error'] === 'forbidden') throw new CinetpayV1Error('RELAY_FORBIDDEN');
    if (response.status === 502 && data['error'] === 'cinetpay_unreachable') throw new CinetpayV1Error('UPSTREAM_UNREACHABLE');
    if (data['code'] === 2011 || data['code'] === '2011') throw new CinetpayV1Error('IP_NOT_ALLOWED');
  }
  if (!response.ok) throw new CinetpayV1Error('REFUSED');
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new CinetpayV1Error('INVALID_RESPONSE');
  return json as Json;
}

export async function cinetpayV1Login(cfg: Config, fetcher: typeof fetch = fetch): Promise<string> {
  const json = await call(cfg, '/v1/oauth/login', 'POST', null, { api_key: cfg.key, api_password: cfg.password }, fetcher);
  if (json['code'] !== 200 || json['status'] !== 'OK' || typeof json['access_token'] !== 'string' || !json['access_token']) throw new CinetpayV1Error('REFUSED');
  return json['access_token'];
}

export async function cinetpayV1Health(env: Record<string, string | undefined> = process.env, fetcher: typeof fetch = fetch) {
  const cfg = cinetpayV1Config(env);
  if (!cfg) return { ok: false, code: 'MISSING' };
  try {
    await cinetpayV1Login(cfg, fetcher);
    return { ok: true, code: 'AUTHENTICATED_SANDBOX' };
  } catch (error) { return { ok: false, code: error instanceof CinetpayV1Error ? error.reason : 'NETWORK' }; }
}

export function cinetpayV1HealthMessage(code: string) {
  switch (code) {
    case 'AUTHENTICATED_SANDBOX': return 'Connexion sandbox acceptée ; aucun encaissement réel autorisé';
    case 'RELAY_UNAUTHORIZED': return 'Relais : HTTP 401. La clé partagée de l’application ne correspond pas au RELAY_TOKEN actif sur le VPS. CinetPay n’a pas été contacté.';
    case 'RELAY_FORBIDDEN': return 'Relais : HTTP 403. Le chemin ou la destination sandbox est refusé par le relais.';
    case 'UPSTREAM_UNREACHABLE': return 'Relais joignable, mais il ne peut pas joindre CinetPay sandbox (HTTP 502).';
    case 'IP_NOT_ALLOWED': return 'CinetPay refuse l’adresse IP sortante (code 2011). Faire autoriser l’IPv4 du VPS dans le compte sandbox.';
    case 'REDIRECT_REFUSED': return 'Redirection du relais refusée : vérifier son adresse HTTPS, sans transmettre les clés à une autre adresse.';
    case 'MISSING': return 'Réglages sandbox absents ou invalides : environnement, clé de test, mot de passe ou relais HTTPS.';
    case 'NETWORK': return 'Connexion HTTPS au relais impossible ou délai dépassé.';
    case 'INVALID_RESPONSE': return 'Réponse sandbox non conforme au format CinetPay v1 attendu.';
    default: return 'CinetPay a refusé la connexion sandbox ; vérifier les identifiants d’essai. Aucun paiement lancé.';
  }
}

export type SandboxInit = { reference: string; amount: number; label: string; customer: SandboxCustomer; base: string; method?: typeof CI_SANDBOX_METHODS[number] };

export async function cinetpayV1Init(cfg: Config, input: SandboxInit, accessToken: string, fetcher: typeof fetch = fetch) {
  // v1 reference limit is 30, unlike the historic 31-character v2 references.
  if (!/^SNK[0-9A-F]{26}$/.test(input.reference) || !Number.isSafeInteger(input.amount) || input.amount < 100 || input.amount > 2500000 || input.amount % 5 !== 0 || !input.customer.firstName.trim() || !input.customer.lastName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customer.email) || (input.method && !CI_SANDBOX_METHODS.includes(input.method))) throw new CinetpayV1Error('INVALID_INPUT');
  let base: URL;
  try { base = new URL(input.base); } catch { throw new CinetpayV1Error('INVALID_INPUT'); }
  if (base.protocol !== 'https:' || base.username || base.password) throw new CinetpayV1Error('INVALID_INPUT');
  const callback = `${base.origin}/api/public/cinetpay-return?tx=${input.reference}`;
  const json = await call(cfg, '/v1/payment', 'POST', accessToken, {
    currency: 'XOF', merchant_transaction_id: input.reference, amount: input.amount,
    lang: 'fr', designation: input.label.slice(0, 120),
    client_email: input.customer.email, client_first_name: input.customer.firstName, client_last_name: input.customer.lastName,
    success_url: callback, failed_url: callback, notify_url: `${base.origin}/api/public/cinetpay-webhook`,
    channel: 'PUSH', direct_pay: false,
    ...(input.method ? { payment_method: input.method } : {}),
  }, fetcher);
  // A duplicate reference must be checked, never interpreted as paid or retried with a new reference.
  if (json['code'] === 1200) return { kind: 'existing' as const, reference: input.reference };
  if (json['code'] !== 200 || json['status'] !== 'OK' || json['merchant_transaction_id'] !== input.reference || typeof json['payment_url'] !== 'string' || typeof json['payment_token'] !== 'string' || !json['payment_token'] || typeof json['notify_token'] !== 'string' || !json['notify_token'] || typeof json['transaction_id'] !== 'string' || !json['transaction_id']) throw new CinetpayV1Error('INVALID_RESPONSE');
  let checkout: URL;
  try { checkout = new URL(json['payment_url']); } catch { throw new CinetpayV1Error('INVALID_RESPONSE'); }
  if (checkout.origin !== CINETPAY_V1_CHECKOUT || checkout.username || checkout.password) throw new CinetpayV1Error('INVALID_RESPONSE');
  // Internal result only: payment and notification tokens must never reach diagnostics.
  return { kind: 'initiated' as const, reference: input.reference, url: checkout.href, paymentToken: json['payment_token'], notifyToken: json['notify_token'], transactionId: json['transaction_id'] };
}

export async function cinetpayV1Check(cfg: Config, reference: string, accessToken: string, fetcher: typeof fetch = fetch) {
  if (!/^SNK[0-9A-F]{26}$/.test(reference)) throw new CinetpayV1Error('INVALID_INPUT');
  const json = await call(cfg, `/v1/payment/${encodeURIComponent(reference)}`, 'GET', accessToken, null, fetcher);
  if (json['merchant_transaction_id'] !== reference) throw new CinetpayV1Error('INVALID_RESPONSE');
  const status = json['status'];
  if (typeof status !== 'string' || !['SUCCESS', 'INITIATED', 'PENDING', 'EXPIRED', 'FAILED'].includes(status)) throw new CinetpayV1Error('INVALID_RESPONSE');
  // The documented v1 status response does not independently contain amount/currency.
  // Never translate it to a paid business record or unlock a subscription.
  return { reference, status, settlementAllowed: false as const };
}

export function verifyCinetpayV1Notify(received: string, expected: string) {
  if (!received || !expected || received.length > 4096 || expected.length > 4096 || received.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return difference === 0;
}