import { describe, expect, it } from 'vitest';
import { oscDocuments, oscErrors, type OscInput } from './osc';

const base: OscInput = { categorie_osc: 'association', denomination: 'Avenir', objet: 'Éducation', adresse_siege: 'Cocody', adresse_postale: 'BP 1', telephone: '0700000000', email: 'a@b.ci', date_agc: '2026-11-01', fondateurs: [{ nom: 'A' }], dirigeants: [{ nom: 'A' }, { nom: 'B' }], commissaires: [{ nom: 'C' }] };

describe('création OSC', () => {
  it('accepte une association complète', () => expect(oscErrors(base)).toEqual([]));
  it('exige deux dirigeants', () => expect(oscErrors({ ...base, dirigeants: [{ nom: 'A' }] }).join()).toMatch(/deux membres/));
  it('interdit le cumul exécutif / contrôle', () => expect(oscErrors({ ...base, commissaires: [{ nom: 'b' }] }).join()).toMatch(/à la fois/));
  it('ONG : deux États minimum', () => {
    expect(oscErrors({ ...base, categorie_osc: 'ong_nationale', pays_intervention: ['CI'] }).join()).toMatch(/deux États/);
    expect(oscErrors({ ...base, categorie_osc: 'ong_nationale', pays_intervention: ['CI', 'GH'] })).toEqual([]);
  });
  it('réseau : cinq membres', () => expect(oscErrors({ ...base, categorie_osc: 'reseau', organisations_membres: ['1', '2', '3', '4'] }).join()).toMatch(/cinq/));
  it('fondation : modèle ministériel obligatoire', () => expect(oscErrors({ ...base, categorie_osc: 'fondation_rup', dotation_initiale: 1000000 }).join()).toMatch(/ministériel/));
  it('association : statuts OSC-003 générés, ONG sans OSC-003', () => {
    expect(oscDocuments('association').generate.map(x => x.code)).toContain('OSC-003');
    expect(oscDocuments('ong_nationale').generate.map(x => x.code)).not.toContain('OSC-003');
    expect(oscDocuments('fondation_rup').collect.map(x => x.key)).toContain('statuts_type_ministere');
  });
});
