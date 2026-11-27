import { describe, expect, it } from 'vitest';
import { applyCinetpayPayment, cinetpayInit, verifyCinetpayToken } from '@/one/cinetpay.server';
import { cinetpayHmacData } from '@/one/cinetpay';

const cfg = { apikey: 'k', siteId: '123', secret: 's3cret' };
const TX = `SNK${'1'.repeat(28)}`;
const answer = (json: unknown) => (async () => new Response(JSON.stringify(json), { status: 200 })) as unknown as typeof fetch;
function db(amount = 20000) {
  const calls: Record<string, unknown>[] = [];
  return { calls, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { amount, provider: 'cinetpay' }, error: null }) }) }) }),
    rpc: async (_f: string, a: Record<string, unknown>) => { calls.push(a); return { error: null }; } };
}
async function sign(form: Record<string, string>, secret: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(cinetpayHmacData(form)))), b => b.toString(16).padStart(2, '0')).join('');
}

describe('CinetPay : 5 essais de paiement simulés (aucun argent réel)', () => {
  it('1. paiement accepté au bon montant en XOF → payé', async () => {
    const d = db();
    expect(await applyCinetpayPayment(d, cfg, TX, answer({ code: '00', data: { status: 'ACCEPTED', amount: '20000', currency: 'XOF' } }))).toBe('PAID');
    expect(d.calls[0]?.['p_status']).toBe('PAID');
  });
  it('2. paiement refusé par le client → échec', async () => {
    expect(await applyCinetpayPayment(db(), cfg, TX, answer({ code: '627', message: 'TRANSACTION_CANCEL', data: { status: 'REFUSED' } }))).toBe('FAILED');
  });
  it('3. montant différent du prix Sankofa → jamais payé', async () => {
    const d = db();
    expect(await applyCinetpayPayment(d, cfg, TX, answer({ code: '00', data: { status: 'ACCEPTED', amount: '100', currency: 'XOF' } }))).toBe('PENDING');
    expect(d.calls).toHaveLength(0);
  });
  it('4. notification à la signature fausse → refusée ; vraie signature → acceptée', async () => {
    const form = { cpm_site_id: '123', cpm_trans_id: TX, cpm_amount: '20000', cpm_currency: 'XOF' };
    expect(await verifyCinetpayToken(form, await sign(form, 'autre'), cfg.secret)).toBe(false);
    expect(await verifyCinetpayToken(form, await sign(form, cfg.secret), cfg.secret)).toBe(true);
  });
  it('5. ouverture du paiement : montant invalide ou référence étrangère refusés', async () => {
    const ok = answer({ code: '201', data: { payment_url: 'https://checkout.cinetpay.com/x', payment_token: 't' } });
    expect(await cinetpayInit(cfg, { transactionId: TX, amount: 20003, label: 'x', base: 'https://a' }, ok)).toBeNull();
    expect(await cinetpayInit(cfg, { transactionId: 'ABC123', amount: 20000, label: 'x', base: 'https://a' }, ok)).toBeNull();
    expect((await cinetpayInit(cfg, { transactionId: TX, amount: 20000, label: 'Formalisation', base: 'https://a' }, ok))?.url).toContain('cinetpay');
  });
});
