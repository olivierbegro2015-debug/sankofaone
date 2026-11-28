import { describe, it, expect } from 'vitest';
import { languageStage } from '../one/nativeVoice';
import { routeConversation, routeQuestion } from '../one/aiRouter';

const base = { playable: 0, preview: 0, validated: 0, intentsCovered: 0, intentsTotal: 10, engine: false };
describe('statut réel des langues', () => {
  it('sans voix validée : en préparation', () => expect(languageStage(base)).toBe('PREPARATION'));
  it('voix en aperçu équipe : en test', () => expect(languageStage({ ...base, preview: 2 })).toBe('TEST'));
  it('voix publiées sans moteur : validée, jamais en production', () => expect(languageStage({ ...base, playable: 10, intentsCovered: 10 })).toBe('VALIDATED'));
  it('production seulement avec moteur et toutes les intentions', () => {
    expect(languageStage({ ...base, playable: 5, intentsCovered: 5, engine: true })).toBe('VALIDATED');
    expect(languageStage({ ...base, playable: 10, intentsCovered: 10, engine: true })).toBe('PRODUCTION');
  });
});

describe('suite de conversation de Djeli', () => {
  it('une relance courte garde le sujet précédent', () => {
    const first = 'Combien coûte la création d’une SARL ?';
    expect(routeQuestion(first).intent).not.toBe('GENERAL');
    expect(routeConversation([first, 'et en ligne ?']).intent).toBe(routeQuestion(first).intent);
  });
});
