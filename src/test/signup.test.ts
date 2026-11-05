import { describe, it, expect } from 'vitest';
import { signupSchema } from '../one/signup';
const base = { firstName: 'Awa', lastName: 'Koné', password: 'Long-password-2026' };
describe('signup contacts', () => {
  it('accepts email only', () => expect(signupSchema.safeParse({ ...base, email: 'test@example.org', phone: '' }).success).toBe(true));
  it('accepts phone only', () => expect(signupSchema.safeParse({ ...base, email: '', phone: '+225 07 00 00 00 00' }).success).toBe(true));
  it('accepts both', () => expect(signupSchema.safeParse({ ...base, email: 'test@example.org', phone: '+2250700000000' }).success).toBe(true));
  it('rejects neither', () => expect(signupSchema.safeParse({ ...base, email: '', phone: '' }).success).toBe(false));
  it('rejects malformed phone', () => expect(signupSchema.safeParse({ ...base, email: '', phone: 'not a phone' }).success).toBe(false));
});