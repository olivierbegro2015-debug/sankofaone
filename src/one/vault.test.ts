import { describe, expect, it } from 'vitest';
import { groupVersions, matchesSearch, shareError, shareState } from './vault';

const doc = (id: string, name: string, version: number, createdAt = '2026-11-01T10:00:00Z') => ({ id, name, category: 'Juridique', version, createdAt, checksum: 'abcdef0123456789' });

describe('coffre documentaire', () => {
  it('regroupe les versions, la plus récente en tête', () => {
    const g = groupVersions([doc('a', 'statuts.pdf', 1), doc('b', 'statuts.pdf', 3), doc('c', 'statuts.pdf', 2), doc('d', 'bail.pdf', 1)]);
    const statuts = g.find(x => x.latest.name === 'statuts.pdf')!;
    expect(statuts.latest.id).toBe('b');
    expect(statuts.older.map(d => d.id)).toEqual(['c', 'a']);
    expect(g).toHaveLength(2);
  });
  it('recherche sans accents et sur plusieurs mots', () => {
    expect(matchesSearch(doc('a', 'Procès-verbal AGE.pdf', 1), 'proces age')).toBe(true);
    expect(matchesSearch(doc('a', 'Bail.pdf', 1), 'novembre 2026')).toBe(true);
    expect(matchesSearch(doc('a', 'Bail.pdf', 1), 'statuts')).toBe(false);
  });
  it('limite la durée à 30 jours et 20 téléchargements', () => {
    expect(shareError({ recipient: 'Maître Koné', days: 7, maxDownloads: 5 })).toBeNull();
    expect(shareError({ recipient: 'Maître Koné', days: 31, maxDownloads: 5 })).toMatch(/30/);
    expect(shareError({ recipient: 'Maître Koné', days: 7, maxDownloads: 21 })).toMatch(/20/);
    expect(shareError({ recipient: '', days: 7, maxDownloads: 5 })).toMatch(/destinataire/);
  });
  it('un lien révoqué, expiré ou épuisé ne fonctionne plus', () => {
    const at = new Date('2026-11-05T12:00:00Z');
    const base = { expiresAt: '2026-11-10T00:00:00Z', revokedAt: null, downloadCount: 0, maxDownloads: 2 };
    expect(shareState(base, at)).toBe('ACTIVE');
    expect(shareState({ ...base, revokedAt: '2026-11-05T11:00:00Z' }, at)).toBe('REVOKED');
    expect(shareState({ ...base, expiresAt: '2026-11-05T11:00:00Z' }, at)).toBe('EXPIRED');
    expect(shareState({ ...base, downloadCount: 2 }, at)).toBe('EXHAUSTED');
  });
});
