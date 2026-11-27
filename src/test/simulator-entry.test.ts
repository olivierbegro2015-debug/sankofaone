import { describe, expect, it } from 'vitest';
import { simulatorEntry } from '@/one/simulatorEntry';

describe('boutons sous la photo : arrivée directe', () => {
  it('création ouvre les questions sans redemander la situation', () => {
    expect(simulatorEntry('?country=CI&intention=creer')).toEqual({ intent: 'NEW_ACTIVITY', stage: 'questions' });
  });
  it('entreprise existante ouvre son ajout', () => {
    expect(simulatorEntry('?country=CI&intention=enregistree')).toEqual({ intent: 'ALREADY_REGISTERED', stage: 'registered' });
  });
  it('activité existante ouvre la question sur son ancienneté', () => {
    expect(simulatorEntry('?country=CI&intention=exerce')).toEqual({ intent: 'ALREADY_OPERATING', stage: 'since' });
  });
  it('un lien sans choix connu garde le choix de situation', () => {
    expect(simulatorEntry('')).toEqual({ stage: 'intent' });
    expect(simulatorEntry('?intention=inconnue')).toEqual({ stage: 'intent' });
  });
});