import { describe, expect, it } from 'vitest';
import { circuitInputError, materialChange, mergeRoutes, visaError, type CircuitInput, type PublishedCircuit } from './authorityRegistry';
import { chooseAuthority, routesFor } from './authorityRouting';

const today = '2026-11-23';
const daloa: CircuitInput = { country: 'CI', cityLabel: 'Daloa', kind: 'REGISTRY_COURT', authority: 'Greffe du tribunal de première instance', office: '', court: 'Tribunal de première instance de Daloa', procedures: ['CREATION'], sourceUrl: 'https://example.gouv.ci/greffe', legalBasis: 'AUDCG art. 35', checkedOn: '2026-11-20', reviewBefore: '2027-05-20', note: '' };

describe('visa des lieux de dépôt', () => {
  it('seule l’administration globale donne le visa', () => {
    expect(visaError(daloa, 'AVAILABLE_VALIDATED', { global: false, today })).toMatch(/administration globale/);
    expect(visaError(daloa, 'AVAILABLE_VALIDATED', { global: true, today })).toBeNull();
  });
  it('un greffe sans tribunal compétent n’est pas validé', () => {
    expect(visaError({ ...daloa, court: '' }, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/tribunal compétent/);
  });
  it('sans source https ni base légale, pas de visa', () => {
    expect(visaError({ ...daloa, sourceUrl: '' }, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/source/);
    expect(visaError({ ...daloa, legalBasis: '' }, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/texte/);
  });
  it('la revue doit être dans le futur et au plus 12 mois après la vérification', () => {
    expect(visaError({ ...daloa, reviewBefore: '2026-11-22' }, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/futur/);
    expect(visaError({ ...daloa, reviewBefore: '2027-12-01' }, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/12 mois/);
  });
  it('une date de vérification future est refusée', () => {
    expect(circuitInputError({ ...daloa, checkedOn: '2026-12-01' }, today)).toMatch(/futur/);
  });
  it('hors OHADA, un tribunal exige le texte national', () => {
    const ng = { ...daloa, country: 'NG', cityLabel: 'Lagos', legalBasis: 'CAMA' };
    expect(visaError(ng, 'AVAILABLE_VALIDATED', { global: true, today })).toMatch(/Hors OHADA/);
  });
  it('changer le tribunal ou la source retire le visa, pas la note', () => {
    expect(materialChange(daloa, { ...daloa, court: 'Autre tribunal' })).toBe(true);
    expect(materialChange(daloa, { ...daloa, sourceUrl: 'https://autre.ci' })).toBe(true);
    expect(materialChange(daloa, { ...daloa, note: 'Apporter les originaux' })).toBe(false);
  });
});

describe('voies visées utilisées pour le client', () => {
  const pub: PublishedCircuit = { id: 'a1', country: 'CI', city: 'daloa', kind: 'REGISTRY_COURT', authority: daloa.authority, office: '', court: daloa.court, procedures: ['CREATION'], status: 'AVAILABLE_VALIDATED', sourceUrl: daloa.sourceUrl, checkedOn: daloa.checkedOn, reviewBefore: daloa.reviewBefore, note: '' };
  it('Daloa visée : le greffe de Daloa est proposé et remplace le greffe « à vérifier »', () => {
    const r = chooseAuthority({ country: 'CI', city: 'Daloa', legalForm: 'SARLU', procedure: 'CREATION', today }, mergeRoutes(routesFor('CI'), [pub], 'CI', 'Daloa'));
    expect(r.decision).toBe('PROPOSE');
    expect(r.proposed[0]?.authority).toContain('Daloa');
    expect(r.options.some(o => o.id === 'CI-GREFFE-LOCAL')).toBe(false);
  });
  it('la voie visée ne couvre que ses démarches : la modification reste à vérifier', () => {
    const r = chooseAuthority({ country: 'CI', city: 'Daloa', legalForm: 'SARLU', procedure: 'MODIFICATION', today }, mergeRoutes(routesFor('CI'), [pub], 'CI', 'Daloa'));
    expect(r.decision).toBe('VERIFY');
    expect(r.options.find(o => o.id === 'CI-GREFFE-LOCAL')?.status).toBe('NEEDS_CONFIRMATION');
  });
  it('une ville indisponible n’affiche plus la voie', () => {
    const r = chooseAuthority({ country: 'CI', city: 'Daloa', legalForm: 'SARLU', procedure: 'CREATION', today }, mergeRoutes(routesFor('CI'), [{ ...pub, status: 'UNAVAILABLE' }], 'CI', 'Daloa'));
    expect(r.options.some(o => o.kind === 'REGISTRY_COURT')).toBe(false);
  });
  it('revue dépassée : la voie visée redevient à vérifier', () => {
    const r = chooseAuthority({ country: 'CI', city: 'Daloa', legalForm: 'SARLU', procedure: 'CREATION', today: '2027-06-01' }, mergeRoutes(routesFor('CI'), [pub], 'CI', 'Daloa'));
    expect(r.decision).toBe('VERIFY');
  });
});
