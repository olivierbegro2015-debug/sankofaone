import { describe, it, expect } from 'vitest';
import { parseDjeliActions } from './djeliActions';
describe('parseDjeliActions', () => {
  it('extracts allowed actions and strips tokens', () => expect(parseDjeliActions('Allons-y [[action:create]]')).toEqual({ text: 'Allons-y', actions: ['create'] }));
  it('ignores unknown actions', () => expect(parseDjeliActions('x [[action:pay]]').actions).toEqual([]));
  it('keeps at most three actions', () => expect(parseDjeliActions('[[action:create]][[action:manage]][[action:secure]][[action:grow]]').actions).toHaveLength(3));
});

import { parseDjeliFills } from './djeliActions';
describe('parseDjeliFills', () => {
  it('extrait un préremplissage valide et retire la balise', () => {
    const r = parseDjeliFills('Voici. [[fill:settings|{"Dénomination":"Atelier","Ville":"Abidjan"}]]');
    expect(r.text).toBe('Voici.');
    expect(r.fills).toEqual([{ target: 'settings', values: { 'Dénomination': 'Atelier', Ville: 'Abidjan' } }]);
  });
  it('ignore un module inconnu ou un JSON invalide', () => {
    expect(parseDjeliFills('[[fill:pay|{"a":"1"}]] [[fill:manage|{oops}]]').fills).toEqual([]);
  });
});

import { officialLang } from './simulator';
describe('langue officielle de Djeli par pays', () => {
  it('commence dans la langue officielle moderne du pays', () => {
    expect(officialLang('CI')).toBe('fr');
    expect(officialLang('GH')).toBe('en');
    expect(officialLang('AO')).toBe('pt');
    expect(officialLang('GQ')).toBe('es');
    expect(officialLang('MA')).toBe('ar');
  });
});
