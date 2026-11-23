import { describe, expect, it } from 'vitest';
import { chooseAuthority, CI_ROUTES, type RouteDef } from './authorityRouting';

const today = '2026-11-23';
const base = { country: 'CI', legalForm: 'SARLU', procedure: 'CREATION' as const, today };

describe('choix de l’autorité selon la ville du siège', () => {
  it('Abidjan (commune) : le CEPICI est proposé, le greffe reste à vérifier', () => {
    const r = chooseAuthority({ ...base, city: 'Port-Bouët' });
    expect(r.decision).toBe('PROPOSE');
    expect(r.proposed.map(o => o.id)).toEqual(['CI-CEPICI-ABIDJAN']);
    expect(r.options.find(o => o.id === 'CI-GREFFE-TC-ABIDJAN')?.status).toBe('NEEDS_CONFIRMATION');
  });

  it('Daloa : aucune voie validée, CEPICI et greffe du tribunal compétent restent à vérifier', () => {
    const r = chooseAuthority({ ...base, city: 'Daloa' });
    expect(r.decision).toBe('VERIFY');
    expect(r.proposed).toEqual([]);
    expect(r.options.map(o => o.id).sort()).toEqual(['CI-CEPICI-ABIDJAN', 'CI-GREFFE-LOCAL']);
  });

  it('Bouaké : le bureau régional n’est pas proposé tant qu’il n’est pas validé', () => {
    const r = chooseAuthority({ ...base, city: 'Bouake' });
    expect(r.decision).toBe('VERIFY');
    expect(r.options.find(o => o.id === 'CI-CEPICI-BOUAKE')?.status).toBe('NEEDS_CONFIRMATION');
  });

  it('modification à Abidjan : le greffe du Tribunal de commerce est proposé', () => {
    const r = chooseAuthority({ ...base, city: 'Cocody', procedure: 'MODIFICATION' });
    expect(r.proposed.map(o => o.id)).toEqual(['CI-GREFFE-TC-ABIDJAN']);
  });

  it('deux voies validées : le client choisit', () => {
    const routes: RouteDef[] = CI_ROUTES.map(r => r.id === 'CI-GREFFE-TC-ABIDJAN' ? { ...r, coverage: [{ ...r.coverage[0]!, status: { CREATION: 'AVAILABLE_VALIDATED' } }] } : r);
    const r = chooseAuthority({ ...base, city: 'Plateau' }, routes);
    expect(r.decision).toBe('CHOOSE');
    expect(r.proposed).toHaveLength(2);
  });

  it('source expirée : la voie validée redevient à vérifier', () => {
    const r = chooseAuthority({ ...base, city: 'Abidjan', today: '2027-06-01' });
    expect(r.decision).toBe('VERIFY');
    expect(r.options.find(o => o.id === 'CI-CEPICI-ABIDJAN')).toMatchObject({ status: 'NEEDS_CONFIRMATION', expired: true });
  });

  it('ville absente : demander la ville', () => {
    expect(chooseAuthority({ ...base, city: '  ' }).decision).toBe('NEED_CITY');
  });

  it('entreprenant ivoirien : jamais CEPICI ni greffe, seulement pde.ci', () => {
    expect(chooseAuthority({ ...base, city: 'Abidjan', legalForm: 'EI', entreprenant: true }).decision).toBe('ENTREPRENANT_PORTAL');
  });

  it('association : autre autorité que le RCCM', () => {
    expect(chooseAuthority({ ...base, city: 'Abidjan', legalForm: 'ASSOCIATION' }).decision).toBe('OTHER_AUTHORITY');
  });

  it('autre pays OHADA : greffe compétent à vérifier, rien de proposé', () => {
    const r = chooseAuthority({ ...base, country: 'SN', city: 'Dakar' });
    expect(r.decision).toBe('VERIFY');
    expect(r.options.some(o => o.kind === 'REGISTRY_COURT')).toBe(true);
  });

  it('hors OHADA : le tribunal n’est jamais affiché sans texte national', () => {
    const r = chooseAuthority({ ...base, country: 'NG', city: 'Lagos', legalForm: 'SARL' });
    expect(r.decision).toBe('VERIFY');
    expect(r.options.some(o => o.kind === 'REGISTRY_COURT')).toBe(false);
  });
});
