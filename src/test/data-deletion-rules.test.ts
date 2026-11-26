import { describe, expect, it } from 'vitest';
import { nextStatus, daysLeft } from '@/one/dataDeletionRules';

describe('data deletion handling', () => {
  it('refuses to close as deleted before identity is verified', () => {
    expect(nextStatus('RECEIVED_IDENTITY_TO_VERIFY', 'complete')).toEqual({ error: 'Vérifie d’abord l’identité du demandeur.' });
  });
  it('requires a known verification method', () => {
    expect('error' in nextStatus('RECEIVED_IDENTITY_TO_VERIFY', 'verify_identity', 'phone_call')).toBe(true);
    expect(nextStatus('RECEIVED_IDENTITY_TO_VERIFY', 'verify_identity', 'account_whatsapp')).toEqual({ status: 'IDENTITY_VERIFIED' });
  });
  it('keeps closed requests closed', () => {
    expect('error' in nextStatus('COMPLETED', 'verify_identity', 'account_email')).toBe(true);
  });
  it('counts the 30-day deadline in days', () => {
    expect(daysLeft('2026-12-26T00:00:00Z', Date.parse('2026-11-26T00:00:00Z'))).toBe(30);
  });
});
