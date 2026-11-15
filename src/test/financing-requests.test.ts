import { describe, expect, it } from 'vitest';
import { passportError } from '@/one/businessPassport';
import { FINANCING_REQUESTS_NOTICE, financingByCountry, financingRequestStats } from '@/one/financingRequests';

const now = new Date('2026-11-15T12:00:00Z');
const row = (o: Partial<{ recipientKind: string; expiresAt: string; revokedAt: string | null; viewCount: number; country: string }> = {}) =>
  ({ recipientKind: 'BANK', expiresAt: '2026-12-01T00:00:00Z', revokedAt: null, viewCount: 0, country: 'CI', ...o });
const base = { recipient: 'Ma banque', days: 30, sections: ['company'] };

describe('Demandes de financement partagées', () => {
  it('counts shared, opened, stopped and expired requests only', () => {
    const s = financingRequestStats([row(), row({ viewCount: 2 }), row({ revokedAt: '2026-11-10T00:00:00Z', viewCount: 1 }), row({ expiresAt: '2026-11-01T00:00:00Z', recipientKind: 'MICROFINANCE' })], now);
    expect(s).toEqual({ shared: 4, active: 2, opened: 2, stopped: 1, expired: 1, byKind: [{ kind: 'BANK', count: 3 }, { kind: 'MICROFINANCE', count: 1 }] });
  });
  it('has no field that could mean a credit was granted or refused', () => {
    const keys = Object.keys(financingRequestStats([row({ viewCount: 5 })], now));
    expect(keys.some(k => /grant|accord|approv|refus|decision|credit/i.test(k))).toBe(false);
    expect(FINANCING_REQUESTS_NOTICE).toContain('ne sait jamais si un crédit est accordé');
  });
  it('groups by country for the back-office', () => {
    expect(financingByCountry([row(), row({ country: 'SN', viewCount: 1 }), row({ viewCount: 1 })], now)).toEqual([{ country: 'CI', shared: 2, opened: 1 }, { country: 'SN', shared: 1, opened: 1 }]);
  });
  it('a financing share must say who receives it', () => {
    expect(passportError({ ...base, purpose: 'FINANCING' })).toMatch(/banque, microfinance/);
    expect(passportError({ ...base, purpose: 'FINANCING', recipientKind: 'BANK' })).toBe('');
    expect(passportError({ ...base, purpose: 'LOAN_GRANTED', recipientKind: 'BANK' })).not.toBe('');
    expect(passportError({ ...base, reason: 'CLIENT' })).toBe('');
  });
});
