import { describe, expect, it } from 'vitest';
import { isSpotCheckPending } from '../one/spotCheck';

describe('contrôle par sondage', () => {
  it('concerne un contrat validé automatiquement et tiré au sort', () => expect(isSpotCheckPending('contracts', 'APPROVED', { spotCheck: true })).toBe(true));
  it('est terminé une fois traité par l’équipe', () => expect(isSpotCheckPending('contracts', 'APPROVED', { spotCheck: false })).toBe(false));
  it('ne concerne pas les dossiers de création', () => expect(isSpotCheckPending('formalizations', 'APPROVED', { spotCheck: true })).toBe(false));
});
