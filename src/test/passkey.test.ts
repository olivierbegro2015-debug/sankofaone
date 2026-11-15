import { describe, expect, it } from 'vitest';
import { passkeyLoginAllowed, PASSKEY_MAX_PER_USER, relyingParty } from '@/one/passkey';

describe('fingerprint / face sign-in rules', () => {
  it('shares one passkey site across www.sankofaone.com and sankofaone.com', () => {
    expect(relyingParty('https://www.sankofaone.com')?.rpID).toBe('sankofaone.com');
    expect(relyingParty('https://sankofaone.com')?.rpID).toBe('sankofaone.com');
  });
  it('keeps app and local addresses on their own host', () => {
    expect(relyingParty('https://sankofaone.lovable.app')?.rpID).toBe('sankofaone.lovable.app');
    expect(relyingParty('http://localhost:8080')?.rpID).toBe('localhost');
  });
  it('refuses unknown sites and unencrypted addresses', () => {
    expect(relyingParty('https://evil.com')).toBeNull();
    expect(relyingParty('https://sankofaone.com.evil.com')).toBeNull();
    expect(relyingParty('http://www.sankofaone.com')).toBeNull();
    expect(relyingParty(null)).toBeNull();
  });
  it('stops sign-in attempts at 30 per address in the window', () => {
    expect(passkeyLoginAllowed(29)).toBe(true);
    expect(passkeyLoginAllowed(30)).toBe(false);
  });
  it('allows at most 10 devices per account', () => { expect(PASSKEY_MAX_PER_USER).toBe(10); });
});
