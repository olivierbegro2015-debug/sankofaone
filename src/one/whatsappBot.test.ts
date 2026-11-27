import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, botTurn, menuText } from './whatsappBot';

describe('WhatsApp formalisation path (V5.1 § 9)', () => {
  it('offers the three intentions in the menu', () => {
    expect(menuText()).toContain('1 · Je crée mon entreprise');
    expect(menuText()).toContain('2 · Suivre mon dossier');
    expect(menuText()).toContain('3 · Parler à un conseiller');
  });
  it('asks « As-tu déjà une activité ? » before the five questions, then the country', () => {
    const t1 = botTurn(INITIAL_STATE, '1');
    expect(t1.replies[0]).toContain('As-tu déjà une activité ?');
    const t2 = botTurn(t1.state, '1');
    expect(t2.state.answers['intent']).toBe('ALREADY_OPERATING');
    expect(t2.replies[0]).toContain('Question 1/5');
  });
  it('a registered company is sent to its secure space, never asked for an ID in the chat', () => {
    const t = botTurn(botTurn(INITIAL_STATE, '1').state, '3', 'https://exemple.test');
    expect(t.replies[0]).toContain('https://exemple.test/simulateur?intention=enregistree');
    expect(t.replies[0]).toContain('Ne m’envoie pas ta pièce ici');
    expect(t.state.step).toBe('menu');
  });
  it('the result for an operating activity says it does not fix the legal status', () => {
    let s = botTurn(botTurn(INITIAL_STATE, '1').state, '1').state;
    s = botTurn(s, 'CI').state;
    for (const a of ['1', '1', '1']) s = botTurn(s, a).state;
    const end = botTurn(s, '1', 'https://exemple.test');
    expect(end.replies[0]).toContain('il ne fixe pas seul ta situation légale');
    expect(end.replies[0]).toContain('intention=exerce');
  });
});

describe('pays écrit dans une phrase (audit 27 nov.)', () => {
  it('« En Côte d’Ivoire. » passe à la question suivante sans redemander le pays', () => {
    const t = botTurn({ step: 'q_country', country: null, answers: { intent: 'NEW_ACTIVITY' } }, 'En Côte d’Ivoire.');
    expect(t.state.country).toBe('CI');
    expect(t.state.step).toBe('q_activity');
  });
  it('« au Sénégal » est reconnu', () => {
    expect(botTurn({ step: 'q_country', country: null, answers: {} }, 'je veux au Sénégal').state.country).toBe('SN');
  });
});
