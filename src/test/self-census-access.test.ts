import { describe, it, expect } from 'vitest';
import { censusSeesIndividuals, maskSmallGroups, maskChannels } from '@/one/selfCensus';
import { DESK_ROLES } from '@/one/desk/roles';

describe('fiches individuelles du recensement', () => {
  it('seuls le compte du guichet, le responsable national et les admins voient les fiches nominatives', () => {
    expect(censusSeesIndividuals('OWNER')).toBe(true);
    expect(censusSeesIndividuals('NATIONAL_ADMIN')).toBe(true);
    expect(censusSeesIndividuals('ADMIN')).toBe(true);
    for (const r of DESK_ROLES.filter(r => r !== 'NATIONAL_ADMIN')) expect(censusSeesIndividuals(r)).toBe(false);
    expect(censusSeesIndividuals(null)).toBe(false);
  });
  it('ne montre jamais un nombre de moins de 10, ni ce qui permet de le retrouver', () => {
    expect(maskSmallGroups([['Abobo', 20], ['Yopougon', 6], ['Bouaké', 5]])).toEqual([['Abobo', 20], ['Autres (petits groupes)', 11]]);
    // 1 personne à Cocody : « total − Abobo » la redonnerait, les deux sont donc réunis.
    expect(maskSmallGroups([['Abobo', 20], ['Cocody', 1]])).toEqual([['Autres (petits groupes)', 21]]);
    expect(maskSmallGroups([['Abobo', 4], ['Cocody', 3]])).toEqual([]);
    expect(maskChannels(20, 1)).toEqual({ web: null, whatsapp: null });
    expect(maskChannels(20, 0)).toEqual({ web: 20, whatsapp: 0 });
  });
});
