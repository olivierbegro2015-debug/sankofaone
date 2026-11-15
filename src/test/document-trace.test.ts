import { describe, expect, it } from 'vitest';
import { compareFile, internallyReviewed, shareState, traceStages, type DocumentTraceData } from '@/one/documentTrace';
import { depositDocumentIds, documentStatus } from '@/one/documentStatus';

const d = { id: 'd2', name: 'Statuts.pdf', category: 'Formalisation', version: 2, createdAt: '2026-11-01T00:00:00Z', checksum: 'b'.repeat(64), size: 1, mimeType: 'application/pdf' };
const base: DocumentTraceData = { doc: d, status: 'SANKOFA_DRAFT', links: [], jobs: [], reviews: [], ancestors: [], descendants: [], shares: null };

describe('SANKOFA TRUST (F11)', () => {
  it('a file is recognised as identical, newer, older or changed', () => {
    const t = { ...base, ancestors: [{ id: 'd1', name: 'x', version: 1, createdAt: '', checksum: 'a'.repeat(64), relation: 'CORRECTED' as const }], descendants: [{ id: 'd3', name: 'x', version: 3, createdAt: '', checksum: 'c'.repeat(64), relation: 'SIGNED' as const }] };
    expect(compareFile('B'.repeat(64), t)).toBe('SAME');
    expect(compareFile('c'.repeat(64), t)).toBe('NEWER');
    expect(compareFile('a'.repeat(64), t)).toBe('OLDER');
    expect(compareFile('e'.repeat(64), t)).toBe('DIFFERENT');
  });
  it('an internal approval counts only for the exact version and content reviewed, and the latest decision wins', () => {
    const ok = { decision: 'APPROVED_INTERNAL' as const, version: 2, checksum: d.checksum, createdAt: '2026-11-02T00:00:00Z' };
    expect(internallyReviewed([ok], 2, d.checksum)).toBe(true);
    expect(internallyReviewed([ok], 2, 'f'.repeat(64))).toBe(false);
    expect(internallyReviewed([ok, { ...ok, decision: 'CHANGES_REQUESTED', createdAt: '2026-11-03T00:00:00Z' }], 2, d.checksum)).toBe(false);
  });
  it('generated, reviewed, signed, deposited and official are told apart; official only via the recorded proof', () => {
    expect(traceStages(base)).toEqual(['GENERATED']);
    expect(traceStages({ ...base, reviews: [{ decision: 'APPROVED_INTERNAL', version: 2, checksum: d.checksum, createdAt: '' }] })).toEqual(['GENERATED', 'INTERNAL_REVIEWED']);
    expect(traceStages({ ...base, doc: { ...d, category: 'Signés' }, status: 'SIGNED' })).toEqual(['SIGNED']);
    expect(traceStages({ ...base, doc: { ...d, category: 'Juridique' }, status: 'CLIENT_UPLOAD' })).toEqual(['CLIENT_UPLOAD']);
    expect(traceStages({ ...base, status: 'CLIENT_UPLOAD', doc: { ...d, category: 'Juridique' }, links: [{ recordId: 'r', recordTitle: 'R', role: 'OFFICIAL_PROOF', source: 'RECORD_FIELD', field: 'officialDocumentId', action: '', createdAt: '' }] })).not.toContain('OFFICIAL');
    expect(traceStages({ ...base, status: 'OFFICIAL_VERIFIED', doc: { ...d, category: 'Juridique' } })).toContain('OFFICIAL');
  });
  it('a deposit receipt is shown as a proof of filing, not as the official document', () => {
    const recs = [{ kind: 'formalizations' as const, status: 'DEPOSIT_REPORTED', data: { depositDocumentId: 'r1' } }];
    expect(documentStatus({ id: 'r1', category: 'Juridique' }, new Set(), depositDocumentIds(recs))).toBe('DEPOSIT_PROOF');
    expect(documentStatus({ id: 'r1', category: 'Juridique' }, new Set())).toBe('CLIENT_UPLOAD');
  });
  it('expired, stopped or used-up share links are rejected', () => {
    const now = new Date('2026-11-15T00:00:00Z');
    const s = { recipient: 'Banque', expiresAt: '2026-12-01T00:00:00Z', revokedAt: null, downloads: 0, maxDownloads: 3 };
    expect(shareState(s, now)).toBe('ACTIVE');
    expect(shareState({ ...s, expiresAt: '2026-11-14T00:00:00Z' }, now)).toBe('EXPIRED');
    expect(shareState({ ...s, revokedAt: '2026-11-10T00:00:00Z' }, now)).toBe('REVOKED');
    expect(shareState({ ...s, downloads: 3 }, now)).toBe('USED_UP');
  });
});
