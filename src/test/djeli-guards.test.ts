import { describe, expect, it } from 'vitest';
import { finalizeAnswer } from '@/one/aiAnswer';
import { plainTerms } from '@/one/legalGlossary';

const general = { needsSources: false } as never;
describe('Djeli : contrôle des références et mots expliqués', () => {
  it('une référence juridique précise sans source citée rend la réponse incertaine', () => {
    expect(finalizeAnswer('Selon l’article 311, le capital est libre.', general, []).uncertainty).toBe(true);
    expect(finalizeAnswer('Selon la loi n° 2013-546, la signature est valable.', general, []).uncertainty).toBe(true);
  });
  it('une réponse générale sans référence précise reste normale', () => {
    expect(finalizeAnswer('Prépare ta pièce d’identité.', general, []).uncertainty).toBe(false);
  });
  it('explique les termes juridiques présents', () => {
    expect(plainTerms('Les statuts et le RCCM').map(t => t.term)).toEqual(['RCCM', 'Statuts']);
    expect(plainTerms('Bonjour')).toEqual([]);
  });
});
