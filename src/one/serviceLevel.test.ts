import { describe, expect, it } from 'vitest';
import { serviceLevel } from './serviceLevel';
import { COUNTRIES } from './countries';

describe('service level per country', () => {
  it('only Côte d’Ivoire is at execution level', () => {
    expect(COUNTRIES.filter(c => serviceLevel(c.code).tier === 'EXECUTION').map(c => c.code)).toEqual(['CI']);
  });
  it('countries with a confirmed authority and an official list get accompaniment', () => {
    expect(serviceLevel('SN').tier).toBe('ACCOMPAGNEMENT');
    expect(serviceLevel('GH').tier).toBe('ACCOMPAGNEMENT');
  });
  it('countries whose national list has no official source stay at information', () => {
    for (const c of ['SD', 'LY', 'DZ', 'BW', 'ER']) expect(serviceLevel(c).tier).toBe('INFORMATION');
  });
  it('Sankofa One handles physical or digital filing and no longer lists expert appointments', () => {
    expect(serviceLevel('SN').does).toContain('Dépôt physique ou numérique assuré par Sankofa One');
    expect(serviceLevel('SN').does).toContain('Actes juridiques locaux générés automatiquement');
    expect(serviceLevel('SN').does.join(' ')).not.toMatch(/Rendez-vous/);
  });
});
