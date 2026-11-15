import { describe, expect, it } from 'vitest';
import { buildPassport, passportError, passportState } from '@/one/businessPassport';
import type { RecordItem } from '@/one/types';

const biz = { name: 'Boutique Awa', country: 'CI', legalForm: 'SARLU', activity: 'Vente de tissus', city: 'Abidjan' };
const form = (status: string, data: Record<string, unknown> = {}): RecordItem => ({ id: 'f1', businessId: 'b', kind: 'formalizations', title: 'Création', status, data, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-10T00:00:00Z' } as unknown as RecordItem);

describe('passeport entreprise partageable', () => {
  it('requires a recipient, a duration of 7, 30 or 90 days and at least one known part', () => {
    expect(passportError({ recipient: 'Ma banque', days: 30, sections: ['company'], reason: 'CLIENT' })).toBe('');
    expect(passportError({ recipient: 'A', days: 30, sections: ['company'] })).not.toBe('');
    expect(passportError({ recipient: 'Ma banque', days: 365, sections: ['company'] })).not.toBe('');
    expect(passportError({ recipient: 'Ma banque', days: 7, sections: [] })).not.toBe('');
    expect(passportError({ recipient: 'Ma banque', days: 7, sections: ['inconnu'], reason: 'CLIENT' })).not.toBe('');
  });
  it('stops working once revoked or expired', () => {
    const now = new Date('2026-11-15T00:00:00Z');
    expect(passportState({ expiresAt: '2026-12-01T00:00:00Z', revokedAt: null }, now)).toBe('ACTIVE');
    expect(passportState({ expiresAt: '2026-11-14T00:00:00Z', revokedAt: null }, now)).toBe('EXPIRED');
    expect(passportState({ expiresAt: '2026-12-01T00:00:00Z', revokedAt: '2026-11-14T00:00:00Z' }, now)).toBe('REVOKED');
  });
  it('shows only the parts the owner chose', () => {
    const v = buildPassport(biz, [form('IN_REVIEW')], [], ['company']);
    expect(v.items.map(i => i.id)).toEqual(['company']);
  });
  it('shows the official number only after the official proof is recorded and only if chosen', () => {
    const proof = form('OFFICIAL_PROOF_RECORDED', { officialReference: 'CI-ABJ-2026-B-12345', officialDate: '2026-11-09' });
    expect(buildPassport(biz, [proof], [], ['company', 'official']).officialId).toBe('CI-ABJ-2026-B-12345');
    expect(buildPassport(biz, [proof], [], ['company']).officialId).toBeNull();
    expect(buildPassport(biz, [form('APPROVED', { officialReference: 'X' })], [], ['official']).officialId).toBeNull();
    expect(buildPassport(biz, [proof], [], ['company']).registered).toBe(true);
  });
  it('says when an automatic proof still waits for the team re-check', () => {
    expect(buildPassport(biz, [form('OFFICIAL_PROOF_RECORDED', { officialReference: 'R', proofSpotCheck: 'PENDING' })], [], ['official']).pendingRecheck).toBe(true);
  });
});
