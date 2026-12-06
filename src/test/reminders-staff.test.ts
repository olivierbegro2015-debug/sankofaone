import { describe, expect, it } from 'vitest';
import { dueStaffMilestone, staffStepFor } from '@/one/reminders';
const D = 864e5, t0 = Date.parse('2026-12-01T00:00:00Z');
describe('relances équipe', () => {
  it('étape selon le statut, jamais pour un brouillon client', () => {
    expect(staffStepFor({ status: 'IN_REVIEW' })).toBe('review');
    expect(staffStepFor({ status: 'APPROVED' })).toBe('deposit');
    expect(staffStepFor({ status: 'APPROVED', origin: 'ENTREPRENANT_DECLARATION' })).toBeNull();
    expect(staffStepFor({ status: 'OFFICIAL_PROOF_RECORDED', proofAutoPending: true })).toBe('proof_check');
    expect(staffStepFor({ status: 'DRAFT' })).toBeNull();
  });
  it('contrôle relancé à 1, 3 et 7 jours', () => {
    const s = new Date(t0).toISOString();
    expect(dueStaffMilestone('review', s, t0 + 0.5 * D)).toBeNull();
    expect(dueStaffMilestone('review', s, t0 + 4 * D)).toBe(3);
    expect(dueStaffMilestone('review', s, t0 + 30 * D)).toBe(7);
  });
});
