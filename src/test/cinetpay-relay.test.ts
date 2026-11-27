import { describe, expect, it } from 'vitest';
import { cinetpayRoute } from '@/one/cinetpay';

const token = 'x'.repeat(40);
describe('relais IP fixe CinetPay', () => {
  it('passe par le relais quand les deux secrets existent', () => {
    const r = cinetpayRoute('https://api.cinetpay.net/v1/oauth/login', { CINETPAY_RELAY_URL: 'https://relais.legalisafrica.com', CINETPAY_RELAY_TOKEN: token });
    expect(r).toEqual({ url: 'https://relais.legalisafrica.com/v1/oauth/login', headers: { 'X-Relay-Token': token, 'X-Relay-Host': 'api.cinetpay.net' } });
  });
  it('appelle CinetPay directement sans relais configuré', () => {
    expect(cinetpayRoute('https://api.cinetpay.net/v1/payment', {})?.url).toBe('https://api.cinetpay.net/v1/payment');
  });
  it('refuse un relais en http ou une clé trop courte', () => {
    expect(cinetpayRoute('https://api.cinetpay.net/v1/payment', { CINETPAY_RELAY_URL: 'http://1.2.3.4', CINETPAY_RELAY_TOKEN: token })).toBeNull();
    expect(cinetpayRoute('https://api.cinetpay.net/v1/payment', { CINETPAY_RELAY_URL: 'https://r.example', CINETPAY_RELAY_TOKEN: 'court' })).toBeNull();
  });
  it('ne relaie jamais vers un autre site que CinetPay', () => {
    expect(cinetpayRoute('https://evil.example/v1/payment', { CINETPAY_RELAY_URL: 'https://r.example', CINETPAY_RELAY_TOKEN: token })).toBeNull();
  });
});
