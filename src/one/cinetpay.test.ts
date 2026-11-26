import { describe, expect, it } from 'vitest';
import { cinetpayAmountOk, cinetpayDescription, cinetpayHmacData, cinetpayStatus, pickProvider } from './cinetpay';
import { cinetpayConfig, verifyCinetpayToken } from './cinetpay.server';

const base = { cinetpayReady: true, cinetpaySwitch: false, isAdmin: false, joonapayReady: true };

describe('CinetPay à côté de JoonaPay (choix d’Olivier, 18 nov. 2026)', () => {
  it('reste éteint pour les clients tant que l’interrupteur est coupé', () => {
    expect(pickProvider(base)).toBe('joonapay');
    expect(pickProvider({ ...base, joonapayReady: false })).toBeNull();
  });
  it('un administrateur peut l’essayer avant l’allumage', () => { expect(pickProvider({ ...base, isAdmin: true, amount: 20_000 })).toBe('cinetpay'); });
  it('allumé seulement avec les clés', () => {
    expect(pickProvider({ ...base, cinetpaySwitch: true, amount: 5_000 })).toBe('cinetpay');
    expect(pickProvider({ ...base, cinetpayReady: false, cinetpaySwitch: true })).toBe('joonapay');
  });
  it('montant refusé par CinetPay (pas multiple de 5) : JoonaPay', () => {
    expect(cinetpayAmountOk(4_500)).toBe(true);
    expect(cinetpayAmountOk(3_333)).toBe(false);
    expect(pickProvider({ ...base, cinetpaySwitch: true, amount: 3_333 })).toBe('joonapay');
  });
  it('payé seulement si CinetPay confirme le bon montant en XOF', () => {
    expect(cinetpayStatus({ code: '00', data: { status: 'ACCEPTED', amount: '20000', currency: 'XOF' } }, 20_000)).toBe('PAID');
    expect(cinetpayStatus({ code: '00', data: { status: 'ACCEPTED', amount: '100', currency: 'XOF' } }, 20_000)).toBe('PENDING');
    expect(cinetpayStatus({ code: '00', data: { status: 'ACCEPTED', amount: '20000', currency: 'EUR' } }, 20_000)).toBe('PENDING');
    expect(cinetpayStatus({ code: '627', message: 'TRANSACTION_CANCEL' }, 20_000)).toBe('FAILED');
    expect(cinetpayStatus({ code: '662', data: { status: 'WAITING_FOR_CUSTOMER' } }, 20_000)).toBe('PENDING');
  });
  it('aucun paiement ne démarre sans la clé secrète (confirmation impossible)', () => {
    expect(cinetpayConfig({ CINETPAY_API_KEY: 'k', CINETPAY_SITE_ID: '123' })).toBeNull();
    expect(cinetpayConfig({ CINETPAY_API_KEY: 'k', CINETPAY_SITE_ID: '123', CINETPAY_SECRET_KEY: 's' })?.siteId).toBe('123');
  });
  it('description sans caractères refusés', () => { expect(cinetpayDescription('Sankofa One — passage TPE → PME (prorata)')).toBe('Sankofa One passage TPE PME prorata'); });
  it('utilise le secret au nom historique confirmé comme clé CinetPay par Olivier', () => {
    expect(cinetpayConfig({ STRIPE_TEST_API_KEY: 'fixture-cinetpay', CINETPAY_SITE_ID: '123', CINETPAY_SECRET_KEY: 'fixture-signing' })?.apikey).toBe('fixture-cinetpay');
  });
  it('préfère la clé au nom CinetPay quand les deux noms sont configurés', () => {
    expect(cinetpayConfig({ CINETPAY_API_KEY: 'fixture-primary', STRIPE_TEST_API_KEY: 'fixture-legacy', CINETPAY_SITE_ID: '123', CINETPAY_SECRET_KEY: 'fixture-signing' })?.apikey).toBe('fixture-primary');
  });
  it('la clé au nom historique seule ne suffit pas à démarrer un paiement', () => {
    expect(cinetpayConfig({ STRIPE_TEST_API_KEY: 'fixture-cinetpay' })).toBeNull();
    expect(cinetpayConfig({ STRIPE_TEST_API_KEY: 'fixture-cinetpay', CINETPAY_SITE_ID: '123' })).toBeNull();
  });
  it('vérifie le jeton x-token', async () => {
    const form = { cpm_site_id: '123', cpm_trans_id: 'SNK1', cpm_amount: '5000', cpm_currency: 'XOF' };
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(cinetpayHmacData(form)))), b => b.toString(16).padStart(2, '0')).join('');
    expect(await verifyCinetpayToken(form, sig, 'secret')).toBe(true);
    expect(await verifyCinetpayToken({ ...form, cpm_amount: '100' }, sig, 'secret')).toBe(false);
    expect(await verifyCinetpayToken(form, null, 'secret')).toBe(false);
  });
});
