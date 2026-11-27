import { describe, expect, it } from 'vitest';
import { cinetpayV1Config, sandboxTestReference } from '@/one/cinetpayV1';
import { CI_SANDBOX_METHODS, cinetpayV1Login, cinetpayV1Init, cinetpayV1Check, cinetpayV1Health, verifyCinetpayV1Notify } from '@/one/cinetpayV1.server';
import { cinetpayConfig } from '@/one/cinetpay.server';

const env = { CINETPAY_ENVIRONMENT: 'sandbox', CINETPAY_API_KEY: 'sk_test_fixture', CINETPAY_API_PASSWORD: 'fixture-password', CINETPAY_RELAY_URL: 'https://relais.sankofaone.com', CINETPAY_RELAY_TOKEN: 'fixture'.repeat(8) };
function config() {
  const cfg = cinetpayV1Config(env);
  if (!cfg) throw new Error('Invalid test fixture');
  return cfg;
}
const reference = `SNK${'A'.repeat(26)}`;
const input = { reference, amount: 500, label: 'Essai sandbox', customer: { firstName: 'Fixture', lastName: 'Test', email: 'fixture@example.com' }, base: 'https://www.sankofaone.com' };
function mock(body: unknown) {
  const requests: { url: string; options: RequestInit | undefined }[] = [];
  const fetcher: typeof fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return Response.json(body);
  };
  return { fetcher, requests };
}
function success(url = 'https://secure.cinetpay.net/checkout/fixture') {
  return { code: 200, status: 'OK', merchant_transaction_id: reference, payment_url: url, payment_token: 'fixture-payment-token', notify_token: 'fixture-notify-token', transaction_id: 'fixture-provider-id' };
}

describe('CinetPay v1 : contrat officiel simulé, aucun appel marchand', () => {
  it('authentifie via le relais avec les champs v1 et lit le jeton en tête', async () => {
    const m = mock({ code: 200, status: 'OK', access_token: 'fixture-access-token' });
    expect(await cinetpayV1Login(config(), m.fetcher)).toBe('fixture-access-token');
    const request = m.requests[0];
    expect(request?.url).toBe('https://relais.sankofaone.com/v1/oauth/login');
    expect(JSON.parse(String(request?.options?.body))).toEqual({ api_key: 'sk_test_fixture', api_password: 'fixture-password' });
    expect(new Headers(request?.options?.headers).get('X-Relay-Host')).toBe('api.cinetpay.net');
    expect(request?.options?.redirect).toBe('manual');
  });
  it('ne prend pas un jeton imbriqué v2 pour une authentification v1', async () => {
    await expect(cinetpayV1Login(config(), mock({ code: 200, status: 'OK', data: { access_token: 'fixture' } }).fetcher)).rejects.toThrow('REFUSED');
  });
  for (const method of [...CI_SANDBOX_METHODS, 'CHECKOUT'] as const) {
    it(`prépare ${method} sans numéro, OTP ni débit direct`, async () => {
      const m = mock(success());
      const result = await cinetpayV1Init(config(), { ...input, ...(method === 'CHECKOUT' ? {} : { method }) }, 'fixture-bearer', m.fetcher);
      expect(result.kind).toBe('initiated');
      const request = m.requests[0];
      const body = JSON.parse(String(request?.options?.body)) as Record<string, unknown>;
      expect(request?.url).toBe('https://relais.sankofaone.com/v1/payment');
      expect(new Headers(request?.options?.headers).get('Authorization')).toBe('Bearer fixture-bearer');
      expect(body['currency']).toBe('XOF');
      expect(body['amount']).toBe(500);
      expect(body['direct_pay']).toBe(false);
      expect(body['payment_method']).toBe(method === 'CHECKOUT' ? undefined : method);
      expect(body).not.toHaveProperty('client_phone_number');
      expect(body).not.toHaveProperty('otp_code');
    });
  }
  it('refuse un lien de paiement production ou externe', async () => {
    await expect(cinetpayV1Init(config(), input, 'fixture', mock(success('https://secure.cinetpay.co/fixture')).fetcher)).rejects.toThrow('INVALID_RESPONSE');
    await expect(cinetpayV1Init(config(), input, 'fixture', mock(success('https://example.com/fixture')).fetcher)).rejects.toThrow('INVALID_RESPONSE');
  });
  it('refuse une référence historique de 31 caractères avant tout appel', async () => {
    const m = mock(success());
    await expect(cinetpayV1Init(config(), { ...input, reference: `SNK${'A'.repeat(28)}` }, 'fixture', m.fetcher)).rejects.toThrow('INVALID_INPUT');
    expect(m.requests).toHaveLength(0);
  });
  it('lit le statut par GET v1 et ne permet pas la finalisation financière', async () => {
    const m = mock({ code: 100, status: 'SUCCESS', merchant_transaction_id: reference, user: { email: 'fixture@example.com' } });
    expect(await cinetpayV1Check(config(), reference, 'fixture', m.fetcher)).toEqual({ reference, status: 'SUCCESS', settlementAllowed: false });
    expect(m.requests[0]?.url).toBe(`https://relais.sankofaone.com/v1/payment/${reference}`);
    expect(m.requests[0]?.options?.method).toBe('GET');
  });
  it('refuse un statut appartenant à une autre référence', async () => {
    await expect(cinetpayV1Check(config(), reference, 'fixture', mock({ code: 100, status: 'SUCCESS', merchant_transaction_id: 'other' }).fetcher)).rejects.toThrow('INVALID_RESPONSE');
  });
  it('un doublon n’est jamais assimilé à un paiement réussi', async () => {
    expect(await cinetpayV1Init(config(), input, 'fixture', mock({ code: 1200, status: 'TRANSACTION_EXIST' }).fetcher)).toEqual({ kind: 'existing', reference });
  });
  it('réutilise une référence par cas, limitée à 30 caractères', async () => {
    const a = await sandboxTestReference('fixture-user', 'fixture-batch', 0);
    expect(a).toBe(await sandboxTestReference('fixture-user', 'fixture-batch', 0));
    expect(a.length).toBe(29);
    expect(a).not.toBe(await sandboxTestReference('fixture-user', 'fixture-batch', 1));
  });
  it('vérifie le notify_token v1 sans accepter les valeurs absentes', () => {
    expect(verifyCinetpayV1Notify('fixture-token', 'fixture-token')).toBe(true);
    expect(verifyCinetpayV1Notify('fixture-wrong', 'fixture-token')).toBe(false);
    expect(verifyCinetpayV1Notify('', '')).toBe(false);
  });
  it('les clés v1 ne sont jamais utilisables par le chemin v2', () => {
    expect(cinetpayConfig({ ...env, CINETPAY_SITE_ID: '123', CINETPAY_SECRET_KEY: 'fixture' })).toBeNull();
    expect(cinetpayConfig({ CINETPAY_API_KEY: 'sk_test_fixture', CINETPAY_SITE_ID: '123', CINETPAY_SECRET_KEY: 'fixture' })).toBeNull();
  });
  it('le diagnostic ne retourne ni jeton OAuth ni mot de passe', async () => {
    expect(await cinetpayV1Health(env, mock({ code: 200, status: 'OK', access_token: 'fixture-access-token' }).fetcher)).toEqual({ ok: true, code: 'AUTHENTICATED_SANDBOX' });
  });
  it('isole le refus de la clé relais sans renvoyer le contenu de réponse', async () => {
    const fetcher: typeof fetch = async () => Response.json({ error: 'unauthorized', secret: 'fixture-private' }, { status: 401 });
    expect(await cinetpayV1Health(env, fetcher)).toEqual({ ok: false, code: 'RELAY_UNAUTHORIZED' });
  });
  it('refuse une redirection sans suivre une nouvelle destination', async () => {
    let calls = 0;
    const fetcher: typeof fetch = async (_url, options) => {
      calls++;
      expect(options?.redirect).toBe('manual');
      return new Response(null, { status: 302, headers: { Location: 'https://example.com' } });
    };
    expect(await cinetpayV1Health(env, fetcher)).toEqual({ ok: false, code: 'REDIRECT_REFUSED' });
    expect(calls).toBe(1);
  });
  it('distingue le refus IP CinetPay du refus de clé du relais', async () => {
    const fetcher: typeof fetch = async () => Response.json({ code: 2011, status: 'NOT_ALLOWED' }, { status: 403 });
    expect(await cinetpayV1Health(env, fetcher)).toEqual({ ok: false, code: 'IP_NOT_ALLOWED' });
  });
});