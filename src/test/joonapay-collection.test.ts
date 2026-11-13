import { afterEach, describe, expect, it, vi } from 'vitest';
import { joonapayCollectionConfig } from '@/one/joonapay.server';

const keys = () => { vi.stubEnv('JOONAPAY_BASE_URL', 'https://api.example.test'); vi.stubEnv('JOONAPAY_CLIENT_KEY', 'c'); vi.stubEnv('JOONAPAY_SECRET_KEY', 's'); };
afterEach(() => vi.unstubAllEnvs());

describe('JoonaPay: no payment without a confirmation path', () => {
  it('refuses to start a payment when the webhook secret is missing', () => {
    keys(); vi.stubEnv('JOONAPAY_WEBHOOK_SECRET', '');
    expect(joonapayCollectionConfig()).toBeNull();
  });
  it('allows it once API keys and webhook secret are both present', () => {
    keys(); vi.stubEnv('JOONAPAY_WEBHOOK_SECRET', 'w');
    expect(joonapayCollectionConfig()?.base).toBe('https://api.example.test');
  });
  it('still refuses with a webhook secret but no API keys', () => {
    vi.stubEnv('JOONAPAY_BASE_URL', ''); vi.stubEnv('JOONAPAY_WEBHOOK_SECRET', 'w');
    expect(joonapayCollectionConfig()).toBeNull();
  });
});
