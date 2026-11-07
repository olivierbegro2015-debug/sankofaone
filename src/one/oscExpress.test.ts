import { describe, expect, it } from 'vitest';
import { oscFirstIncomplete, oscStepErrors } from './oscExpress';
import type { OscInput } from './osc';

const info: OscInput = { categorie_osc: 'association', denomination: 'Les Amis', objet: 'Entraide', adresse_siege: 'Abidjan', adresse_postale: 'BP 1', telephone: '0707070707', email: 'a@b.ci', date_agc: '2026-01-10' };

describe('OSC guided steps', () => {
  it('blocks the info step until identity fields are filled', () => {
    expect(oscStepErrors({ categorie_osc: 'association' }, 1)).toContain('Dénomination obligatoire.');
    expect(oscStepErrors(info, 1)).toEqual([]);
  });
  it('requires two executive members and one controller on the members step', () => {
    const e = oscStepErrors({ ...info, fondateurs: [{ nom: 'A' }], dirigeants: [{ nom: 'B' }] }, 2);
    expect(e).toContain('L’organe exécutif compte au moins deux membres (art. 29).');
    expect(e).toContain('Indique au moins un membre de l’organe de contrôle.');
    expect(oscStepErrors(info, 2).some(x => x.startsWith('Dénomination'))).toBe(false);
  });
  it('reaches the final step only when every check passes', () => {
    expect(oscFirstIncomplete({ categorie_osc: 'association' })).toBe(1);
    expect(oscFirstIncomplete({ ...info, fondateurs: [{ nom: 'A' }], dirigeants: [{ nom: 'B' }, { nom: 'C' }], commissaires: [{ nom: 'D' }] })).toBe(3);
  });
});
