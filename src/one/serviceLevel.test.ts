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
  it('never promises filing by Sankofa outside execution level', () => {
    expect(serviceLevel('NG').doesNot).toContain('Pas de dépôt par Sankofa One');
  });
});
