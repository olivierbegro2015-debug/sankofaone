import { describe, expect, it } from 'vitest';
import { cinetpayV1Config } from '@/one/cinetpayV1';

const env = { CINETPAY_ENVIRONMENT: 'sandbox', CINETPAY_API_KEY: 'sk_test_fixture', CINETPAY_API_PASSWORD: 'fixture', CINETPAY_RELAY_URL: 'https://relais.sankofaone.com', CINETPAY_RELAY_TOKEN: 'fixture'.repeat(8) };
describe('CinetPay v1 : isolation sandbox', () => {
  it('accepte uniquement les identifiants de test avec le relais HTTPS', () => {
    expect(cinetpayV1Config(env)?.environment).toBe('sandbox');
  });
  it('refuse la production même avec tous les identifiants', () => {
    expect(cinetpayV1Config({ ...env, CINETPAY_ENVIRONMENT: 'production' })).toBeNull();
  });
  it('refuse une clé réelle dans le sandbox', () => {
    expect(cinetpayV1Config({ ...env, CINETPAY_API_KEY: 'sk_live_fixture' })).toBeNull();
  });
  it('ne permet aucun appel direct sans relais', () => {
    expect(cinetpayV1Config({ ...env, CINETPAY_RELAY_URL: '' })).toBeNull();
  });
  it('refuse HTTP et un jeton court', () => {
    expect(cinetpayV1Config({ ...env, CINETPAY_RELAY_URL: 'http://relais.sankofaone.com' })).toBeNull();
    expect(cinetpayV1Config({ ...env, CINETPAY_RELAY_TOKEN: 'court' })).toBeNull();
  });
});