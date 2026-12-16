import { describe, expect, it } from 'vitest';
import { askedQuestions, cleanAnswers, diagnosisDone, firstUnanswered, nextAction, orientPath, sankofaFee, type PathAnswers } from '@/one/informalPath';

const base: PathAnswers = { trade: 'COMMERCE', sub: 'Boutique', started: 'YES', ownAccount: 'YES', team: 'ALONE', place: 'MARKET', since: 'Y1_3', income: 'LT50', registered: 'NO' };
const sol = (over: PathAnswers) => orientPath({ ...base, ...over }).solution;

describe('parcours « Mon activité, mon avenir » : orientation', () => {
  it('petit indépendant seul → statut de l’entreprenant, jamais un dossier Sankofa', () => {
    expect(sol({})).toBe('ENTREPRENANT');
    expect(nextAction('ENTREPRENANT').href).toBe('/entreprenant');
    expect(sankofaFee('ENTREPRENANT')).toBeNull();
  });
  it('salarié non déclaré → orientation sociale, pas de création d’entreprise', () => {
    const o = orientPath({ trade: 'BUILDING', started: 'YES', ownAccount: 'NO' });
    expect(o.solution).toBe('SOCIAL');
    expect(o.alternatives).toEqual([]);
    expect(sankofaFee('SOCIAL')).toBeNull();
  });
  it('déjà enregistré → mise à jour', () => expect(sol({ registered: 'YES' })).toBe('UPDATE'));
  it('plusieurs associés → société ; producteurs associés → coopérative à étudier', () => {
    expect(sol({ team: 'ASSOCIATES' })).toBe('COMPANY');
    expect(sol({ team: 'ASSOCIATES', trade: 'AGRI', sub: 'Élevage' })).toBe('COOP');
  });
  it('commerçant qui vend plus, ou avec employés → entreprise individuelle', () => {
    expect(sol({ income: 'B150_500' })).toBe('EI');
    expect(sol({ team: 'EMPLOYEES' })).toBe('EI');
  });
  it('ne connaît pas ses ventes → recensement d’abord', () => expect(sol({ income: 'UNKNOWN' })).toBe('CENSUS'));
  it('activité pas encore commencée → entreprise individuelle, société en alternative', () => {
    expect(orientPath({ trade: 'DIGITAL', started: 'NO', ownAccount: 'YES', team: 'ALONE' })).toMatchObject({ solution: 'EI', alternatives: ['COMPANY'] });
  });
  it('« je ne sais pas » si enregistré → à vérifier', () => expect(orientPath({ ...base, registered: 'UNKNOWN' }).checkRegistration).toBe(true));
  it('métier réglementé signalé', () => expect(orientPath({ ...base, trade: 'TRANSPORT', sub: 'Taxi ou VTC' }).regulated).toBe(true));
});

describe('parcours : questions et frais', () => {
  it('un salarié n’a que deux questions', () => {
    expect(askedQuestions({ ownAccount: 'NO' }).map(q => q.key)).toEqual(['started', 'ownAccount']);
    expect(diagnosisDone({ trade: 'FOOD', started: 'YES', ownAccount: 'NO' })).toBe(true);
  });
  it('reprend à la première question sans réponse', () => {
    expect(firstUnanswered({ trade: 'FOOD', started: 'YES', ownAccount: 'YES' })).toBe(2);
    expect(diagnosisDone(base)).toBe(true);
  });
  it('accompagnement : 20 000 FCFA en entreprise individuelle, à partir de 35 000 en société', () => {
    expect(sankofaFee('EI')).toEqual({ amount: 20_000, from: false });
    expect(sankofaFee('COMPANY')).toEqual({ amount: 35_000, from: true });
    expect(sankofaFee('CENSUS')).toBeNull();
  });
  it('un brouillon enregistré ne garde que les réponses connues', () => {
    expect(cleanAnswers({ trade: 'COMMERCE', sub: 'x', team: '<script>', income: 'LT50', other: 1 })).toEqual({ trade: 'COMMERCE', income: 'LT50' });
  });
});

import { isSafeNext } from '@/one/nextPath';
describe('retour au parcours après connexion', () => {
  it('accepte seulement une étape du parcours', () => {
    expect(isSafeNext('/transition?etape=5')).toBe(true);
    expect(isSafeNext('/transition?etape=9')).toBe(false);
    expect(isSafeNext('/transition?etape=5&x=//evil.example')).toBe(false);
  });
});
