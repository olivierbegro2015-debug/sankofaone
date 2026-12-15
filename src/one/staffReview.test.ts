import { describe, expect, it } from 'vitest';
import { addReviewNote, idExpired, previewKind } from './staffReview';

describe('back-office dossier sheet helpers', () => {
  it('adds a ready-made sentence once, after what the operator wrote', () => {
    expect(addReviewNote('', 'CNI illisible.')).toBe('CNI illisible.');
    expect(addReviewNote('Bonjour', 'CNI illisible.')).toBe('Bonjour\nCNI illisible.');
    expect(addReviewNote('Bonjour\nCNI illisible.', 'CNI illisible.')).toBe('Bonjour\nCNI illisible.');
  });
  it('flags an ID as expired only when its date is before today', () => {
    expect(idExpired('2026-11-17', '2026-11-18')).toBe(true);
    expect(idExpired('2026-11-18', '2026-11-18')).toBe(false);
    expect(idExpired('', '2026-11-18')).toBe(false);
    expect(idExpired('17/11/2026', '2026-11-18')).toBe(false);
  });
  it('previews only images and PDF in the sheet', () => {
    expect(previewKind('application/pdf')).toBe('pdf');
    expect(previewKind('image/jpeg')).toBe('image');
    expect(previewKind('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(null);
  });
});

import { birthExtractProvided } from './staffReview';
describe('ONECI birth extract link (back office)', () => {
  const docs = [{ id: 'a', category: 'Identité' }, { id: 'g', category: 'Formalisation' }];
  it('stays active while the dossier has no birth extract, whatever the file names', () => {
    expect(birthExtractProvided({}, docs)).toBe(false);
    expect(birthExtractProvided({ identityDocumentId: 'a' }, docs)).toBe(false);
    expect(birthExtractProvided({ birthExtractDocumentId: 'missing' }, docs)).toBe(false);
    expect(birthExtractProvided({ birthExtractDocumentId: 'g' }, docs)).toBe(false);
  });
  it('is switched off once the dossier links a birth extract of this business', () => {
    expect(birthExtractProvided({ birthExtractDocumentId: 'a' }, docs)).toBe(true);
  });
});
