import { describe, expect, it } from 'vitest';
import { formalizationProgress } from './insights';
import type { DocumentItem, RecordItem } from './types';

const rec = (status: string): RecordItem => ({ id: status, businessId: 'b', kind: 'formalizations', title: 't', status, createdAt: '', updatedAt: '', data: {} } as RecordItem);
const doc = (category: string): DocumentItem => ({ id: category, businessId: 'b', name: 'n', category, mimeType: 'application/pdf', size: 1, checksum: 'x', version: 1, createdAt: '' });

describe('formalizationProgress (5 étapes)', () => {
  it('starts at step 2 when only the activity exists', () => {
    expect(formalizationProgress([], []).current).toBe(2);
  });
  it('reaches step 4 with ID card and a draft dossier', () => {
    expect(formalizationProgress([rec('DRAFT')], [doc('Identité')]).current).toBe(4);
  });
  it('a dossier sent for review is not yet a formed company', () => {
    const p = formalizationProgress([rec('DEPOSIT_REPORTED')], [doc('Identité')]);
    expect(p.current).toBe(5);
    expect(p.complete).toBe(false);
  });
  it('is complete only with an official proof recorded', () => {
    expect(formalizationProgress([rec('OFFICIAL_PROOF_RECORDED')], [doc('Identité')]).complete).toBe(true);
  });
});
