import { describe, expect, it } from 'vitest';
import { frDate } from '../one/kora';
import { fieldLabel } from '../one/contractLibrary';

describe('texte des contrats', () => {
  it('écrit les dates en français', () => expect(frDate('2026-12-01')).toBe('1 décembre 2026'));
  it('laisse le reste intact', () => expect(frDate('6')).toBe('6'));
  it('nomme les champs manquants en clair', () => expect(fieldLabel('partie_a_forme')).not.toBe('partie_a_forme'));
});
