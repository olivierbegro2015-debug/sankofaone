import { describe, expect, it } from 'vitest';
import { conversationStyle, speechText } from './djeliStyle';

describe('Djeli spoken text', () => {
  it('drops markdown, links, sources and action tags before reading aloud', () => {
    const said = speechText('**Bonjour** ! Va sur [le simulateur](/simulateur) [S1].\n- Étape 1\n- Étape 2 🎉 [[action:create]]');
    expect(said).toBe('Bonjour! Va sur le simulateur. Étape 1 Étape 2');
  });
  it('keeps amounts and plain words intact', () => {
    expect(speechText('Les honoraires sont de 20 000 FCFA.')).toBe('Les honoraires sont de 20 000 FCFA.');
  });
});

describe('Djeli conversation style', () => {
  it('asks for very short spoken answers in voice mode and short written ones otherwise', () => {
    expect(conversationStyle('voice')).toContain('1 à 3 phrases');
    expect(conversationStyle('text')).toContain('2 à 4 phrases');
    expect(conversationStyle()).toContain('Une seule question à la fois');
  });
});
