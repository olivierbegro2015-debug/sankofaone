import { describe, expect, it } from 'vitest';
import { recommendOffer } from '@/one/offers/offerGuide';
import { searchServices } from '@/one/offers/servicesCatalog';

describe('Nos offres : guide et services (cahier du 30 déc.)', () => {
  it('commerçant seul qui veut facturer : Essentiel', () => expect(recommendOffer({ stage: 'REGISTERED', need: 'INVOICE', team: '1', help: 'SELF' }).kind).toBe('TPE'));
  it('créateur d’association : devis OSC', () => expect(recommendOffer({ stage: 'IDEA', need: 'CREATE_OSC' }).kind).toBe('OSC'));
  it('groupe de sociétés : chiffrage', () => expect(recommendOffer({ stage: 'GROUP', need: 'CASH' }).kind).toBe('GROUP'));
  it('contrats ou financement : Business ; suivi prioritaire : Premium', () => {
    expect(recommendOffer({ need: 'CONTRACTS' }).kind).toBe('PME');
    expect(recommendOffer({ need: 'FUNDING', help: 'PRIORITY' }).kind).toBe('PRO');
  });
  it('la recherche ignore les accents et comprend les synonymes', () => {
    expect(searchServices('bilan', 'CI').map(s => s.id)).toEqual(['efsmt', 'efsn']);
    expect(searchServices('ADRESSE', 'CI').map(s => s.id)).toContain('dom3');
    expect(searchServices('impot', 'CI').map(s => s.id)).toContain('dfe');
  });
  it('les services ivoiriens ne sont pas montrés ailleurs', () => expect(searchServices('domiciliation', 'SN')).toEqual([]));
});
