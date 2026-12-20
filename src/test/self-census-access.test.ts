import { describe, it, expect } from 'vitest';
import { censusSeesIndividuals, maskSmallGroups } from '@/one/selfCensus';
import { DESK_ROLES } from '@/one/desk/roles';

describe('fiches individuelles du recensement', () => {
  it('seuls le compte du guichet, le responsable national et les admins voient les fiches nominatives', () => {
    expect(censusSeesIndividuals('OWNER')).toBe(true);
    expect(censusSeesIndividuals('NATIONAL_ADMIN')).toBe(true);
    expect(censusSeesIndividuals('ADMIN')).toBe(true);
    for (const r of DESK_ROLES.filter(r => r !== 'NATIONAL_ADMIN')) expect(censusSeesIndividuals(r)).toBe(false);
    expect(censusSeesIndividuals(null)).toBe(false);
  });
  it('regroupe les groupes de moins de 10 personnes', () => {
    expect(maskSmallGroups([['Abobo', 12], ['Yopougon', 2], ['Bouaké', 1]])).toEqual([['Abobo', 12], ['Autres (petits groupes)', 3]]);
    expect(maskSmallGroups([['Abobo', 12], ['Yopougon', 7]])).toEqual([['Abobo', 12], ['Autres (petits groupes)', 7]]);
  });
});
