import { describe, expect, it } from 'vitest';
import { manualIdentity, identityEntryReady } from '@/one/identityEntry';
describe('saisie de pièce sans IA', () => {
  it('ne prétend pas avoir lu ou vérifié une pièce', () => {
    expect(manualIdentity()).toMatchObject({ readable: false, documentType: 'INCONNU', surname: '', documentNumber: '' });
    expect(identityEntryReady(manualIdentity(), '2026-11-29')).toBe(false);
  });
  it('permet une saisie manuelle complète sans OCR mais refuse une pièce périmée', () => {
    const entry = { ...manualIdentity(), documentType: 'CNI' as const, surname: 'TEST', documentNumber: 'TEST-01', expiryDate: '2027-01-01' };
    expect(identityEntryReady(entry, '2026-11-29')).toBe(true);
    expect(identityEntryReady({ ...entry, expiryDate: '2026-11-28' }, '2026-11-29')).toBe(false);
  });
});