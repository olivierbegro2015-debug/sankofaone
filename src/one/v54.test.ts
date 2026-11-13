import { describe, expect, it } from 'vitest';
import { isSafeOfflineEdit, snapshotPathAllowed, type OfflineEdit } from './offlineVault';
import { activePlan } from './payments';

const userId = '11111111-1111-4111-8111-111111111111';
const businessId = '22222222-2222-4222-8222-222222222222';
const recordId = '33333333-3333-4333-8333-333333333333';
const valid = (): OfflineEdit => ({
  id: '44444444-4444-4444-8444-444444444444',
  userId, businessId, recordId,
  path: `/v2/businesses/${businessId}/formalizations/${recordId}`,
  method: 'PATCH',
  body: { data: { companyName: 'Mon projet', activity: 'Vente', address: 'Abidjan' }, expectedRevision: 2 },
  at: 1,
});

describe('Sankofa One V5.4 — offline security', () => {
  it('only accepts minimal session and scoped business workspace snapshots', () => {
    expect(snapshotPathAllowed('/v2/session')).toBe(true);
    expect(snapshotPathAllowed(`/v2/businesses/${businessId}/workspace`)).toBe(true);
    for (const url of ['/v2/notifications', '/v2/admin/overview',
      `/v2/businesses/${businessId}/documents`,
      `/v2/businesses/${businessId}/documents/${recordId}/download`,
      '/api/public/whatsapp/webhook', '/v2/auth/status']) {
      expect(snapshotPathAllowed(url)).toBe(false);
    }
  });
  it('restricts offline mutations to a single draft formalization PATCH and known harmless fields', () => {
    expect(isSafeOfflineEdit(valid(), userId)).toBe(true);
    expect(isSafeOfflineEdit({ ...valid(), method: 'PATCH', path: '/v2/admin/overview' }, userId)).toBe(false);
    expect(isSafeOfflineEdit({ ...valid(), body: { ...valid().body, data: { identityDocumentId: recordId } } }, userId)).toBe(false);
    expect(isSafeOfflineEdit({ ...valid(), body: { data: {}, expectedRevision: -1 } }, userId)).toBe(false);
    expect(isSafeOfflineEdit({ ...valid(), uncertain: true }, userId)).toBe(false);
    expect(isSafeOfflineEdit(valid(), '55555555-5555-4555-8555-555555555555')).toBe(false);
    expect(isSafeOfflineEdit({ ...valid(), businessId: userId }, userId)).toBe(false);
  });
  it('selects the active PME plan ahead of TPE regardless of payment ordering', () => {
    const now = Date.UTC(2026, 10, 13);
    expect(activePlan([
      { product: 'TPE', status: 'PAID', created_at: new Date(now - 1_000).toISOString() },
      { product: 'PME', status: 'PAID', created_at: new Date(now - 3_000).toISOString() },
    ], now)).toBe('PME');
    expect(activePlan([{ product: 'PME', status: 'PENDING', created_at: new Date(now).toISOString() }], now)).toBe(null);
  });
});
