import { QUESTIONS, simulate } from '@/one/simulator';
import { simText } from '@/one/whatsappSimulator';
import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, botTurn, menuText, parseCountry } from './whatsappBot';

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

it('le simulateur se fait entièrement dans la langue choisie, avec le même conseil', () => {
  let s = botTurn({ ...INITIAL_STATE, answers: { _waDraft: 'brouillon en pause' } }, '1', null, 'en');
  expect(s.replies[0]).toContain('Do you already have a business activity?');
  s = botTurn(s.state, '2', null, 'en');
  s = botTurn(s.state, 'Senegal', null, 'en');
  expect(s.state.country).toBe('SN');
  for (const a of ['1', '1', '1', '1']) s = botTurn(s.state, a, 'https://exemple.test', 'en');
  expect(s.replies[0]).toContain('Recommended form for Senegal: EI');
  expect(s.replies[0]).not.toMatch(/Forme conseillée|Tu |juriste/);
  // Une saisie en pause n'est pas effacée par le simulateur.
  expect(s.state.answers['_waDraft']).toBe('brouillon en pause');
});

it('chaque raison donnée par le simulateur existe dans les cinq langues', () => {
  const values = (id: string) => [...(QUESTIONS.find(q => q.id === id)!.a.map(a => a[0])), ''];
  for (const activity of values('activity')) for (const team of values('team')) for (const goal of values('goal')) for (const country of ['CI', 'OHADA']) {
    for (const reason of simulate({ activity, team, goal, country }).reasons) for (const lang of ['en', 'pt', 'es', 'ar'] as const) expect(simText(reason, lang), reason).not.toBe(reason);
  }
});

it('comprend le nom d’un pays dans les langues officielles', () => {
  expect(parseCountry('Ivory Coast')).toBe('CI');
  expect(parseCountry('Costa do Marfim')).toBe('CI');
  expect(parseCountry('السنغال')).toBe('SN');
});

