import { describe, expect, it } from 'vitest';
import { dueMilestone, reminderFor, reminderKey } from '@/one/reminders';

const day = 864e5;
const t0 = Date.parse('2026-11-01T00:00:00Z');
const at = (d: number) => t0 + d * day;

describe('automatic client reminders', () => {
  it('reminds an unfinished dossier after 2, 7 and 21 days', () => {
    expect(reminderFor({ recordId: 'r', status: 'DRAFT', since: '2026-11-01T00:00:00Z' })).toBe('finish_dossier');
    expect(dueMilestone('finish_dossier', '2026-11-01T00:00:00Z', at(1))).toBeNull();
    expect(dueMilestone('finish_dossier', '2026-11-01T00:00:00Z', at(2.5))).toBe(2);
    expect(dueMilestone('finish_dossier', '2026-11-01T00:00:00Z', at(7))).toBe(7);
    expect(dueMilestone('finish_dossier', '2026-11-01T00:00:00Z', at(21))).toBe(21);
  });
  it('does not flood an old dossier on the first run', () => { expect(dueMilestone('finish_dossier', '2026-11-01T00:00:00Z', at(60))).toBeNull(); });
  it('asks for the certificate only after a deposit without one', () => {
    expect(reminderFor({ recordId: 'r', status: 'DEPOSIT_REPORTED', since: '', hasCertificate: false })).toBe('add_certificate');
    expect(reminderFor({ recordId: 'r', status: 'DEPOSIT_REPORTED', since: '', hasCertificate: true })).toBeNull();
  });
  it('puts pending signatures first', () => { expect(reminderFor({ recordId: 'r', status: 'DEPOSIT_REPORTED', since: '', toSign: 3 })).toBe('sign_documents'); });
  it('asks for a plan once the company is registered without subscription', () => {
    expect(reminderFor({ recordId: 'r', status: 'OFFICIAL_PROOF_RECORDED', since: '', hasPlan: false })).toBe('choose_plan');
    expect(reminderFor({ recordId: 'r', status: 'OFFICIAL_PROOF_RECORDED', since: '', hasPlan: true })).toBeNull();
  });
  it('gives one stable key per dossier and milestone', () => { expect(reminderKey('choose_plan', 'abc', 3)).toBe('remind:choose_plan:abc:3'); });
});
