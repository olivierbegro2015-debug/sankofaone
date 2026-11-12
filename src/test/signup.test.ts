import { describe, it, expect } from 'vitest';
import { signupSchema } from '../one/signup';
const base = { firstName: 'Awa', lastName: 'Koné', password: 'Long-password-2026' };
describe('signup contacts', () => {
  it('accepts email with first and last name', () => expect(signupSchema.safeParse({ ...base, email: 'test@example.org' }).success).toBe(true));
  it('rejects missing email', () => expect(signupSchema.safeParse({ ...base, email: '' }).success).toBe(false));
  it('rejects missing first name', () => expect(signupSchema.safeParse({ ...base, firstName: ' ', email: 'test@example.org' }).success).toBe(false));
  it('rejects missing last name', () => expect(signupSchema.safeParse({ ...base, lastName: '', email: 'test@example.org' }).success).toBe(false));
  it('drops any phone field', () => { const r = signupSchema.safeParse({ ...base, email: 'test@example.org', phone: '+2250700000000' }); expect(r.success && 'phone' in r.data).toBe(false); });
});
