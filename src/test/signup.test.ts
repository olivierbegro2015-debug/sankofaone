import { describe, it, expect } from 'vitest';
import { isTestAddress, isTestSignupUrl, signupSchema, signupTestSchema, signupProfilePreview, TEST_SIGNUP } from '../one/signup';
const base = { firstName: 'Awa', lastName: 'Koné', password: 'Long-password-2026' };
describe('signup contacts', () => {
  it('accepts email with first and last name', () => expect(signupSchema.safeParse({ ...base, email: 'test@example.org' }).success).toBe(true));
  it('rejects missing email', () => expect(signupSchema.safeParse({ ...base, email: '' }).success).toBe(false));
  it('rejects missing first name', () => expect(signupSchema.safeParse({ ...base, firstName: ' ', email: 'test@example.org' }).success).toBe(false));
  it('rejects missing last name', () => expect(signupSchema.safeParse({ ...base, lastName: '', email: 'test@example.org' }).success).toBe(false));
  it('drops any phone field', () => { const r = signupSchema.safeParse({ ...base, email: 'test@example.org', phone: '+2250700000000' }); expect(r.success && 'phone' in r.data).toBe(false); });
});
describe('signup name length matches the profile trigger', () => {
  const long = 'A'.repeat(60);
  it('rejects first + last name longer than 120 characters', () => expect(signupSchema.safeParse({ ...base, firstName: long, lastName: long, email: 'test@example.org' }).success).toBe(false));
  it('accepts exactly 120 characters', () => expect(signupSchema.safeParse({ ...base, firstName: long, lastName: 'B'.repeat(59), email: 'test@example.org' }).success).toBe(true));
});
describe('account-creation test mode', () => {
  it('previews the profile the trigger would store', () => expect(signupProfilePreview({ firstName: ' Awa ', lastName: 'Koné', email: ' awa@example.org ' })).toEqual({ name: 'Awa Koné', email: 'awa@example.org', phone: '', phoneVerified: false }));
  it('refuses a password sent to the server', () => expect(signupTestSchema.safeParse({ firstName: 'Awa', lastName: 'Koné', email: 'a@sankofa-test.invalid', password: 'secret-123' }).success).toBe(false));
  it('refuses any extra field', () => expect(signupTestSchema.safeParse({ firstName: 'Awa', lastName: 'Koné', email: 'a@sankofa-test.invalid', phone: '+2250700000000' }).success).toBe(false));
  it('refuses a real address', () => expect(signupTestSchema.safeParse({ firstName: 'Awa', lastName: 'Koné', email: 'awa@gmail.com' }).success).toBe(false));
  it('refuses a look-alike of a test domain', () => { expect(isTestAddress('a@invalid.com')).toBe(false); expect(isTestAddress('a@example.com.evil.org')).toBe(false); expect(isTestAddress('a@test.ci')).toBe(false); });
  it('accepts reserved test domains', () => { for (const e of ['a@sankofa-test.invalid', 'a@x.test', 'a@example.org', 'a@sub.example', 'a@machine.localhost']) expect(isTestAddress(e)).toBe(true); });
  it('accepts the test data', () => expect(signupTestSchema.safeParse({ firstName: TEST_SIGNUP.firstName, lastName: TEST_SIGNUP.lastName, email: TEST_SIGNUP.email }).success).toBe(true));
  it('detects the test page address', () => { expect(isTestSignupUrl('?mode=signup&test=1')).toBe(true); expect(isTestSignupUrl('?mode=signup')).toBe(false); expect(isTestSignupUrl('?mode=signup&test=0')).toBe(false); });
  it('uses a test address that can never receive mail', () => expect(TEST_SIGNUP.email.endsWith('.invalid')).toBe(true));
});
