import { describe, expect, it } from 'vitest';
import { DIGITAL_DESK, codesByLevel, deskStructures, digitalGapCountries } from '@/one/digitalDesk';
import { COUNTRIES } from '@/one/countries';
import { CI_ONLY_MESSAGE, NOT_CI_MESSAGE, deskAgencies, deskAgency, partnerDraftErrors } from '@/one/partnerProfessions';

describe('digital company creation screening', () => {
  it('covers every platform country with an official link', () => {
    for (const c of COUNTRIES) expect(DIGITAL_DESK[c.code], c.code).toBeDefined();
    for (const v of Object.values(DIGITAL_DESK)) expect(v.url).toMatch(/^https?:\/\//);
  });
  it('lists the 9 countries without any online creation found', () => {
    expect(codesByLevel('none')).toEqual(['CF', 'ER', 'GQ', 'GW', 'KM', 'LY', 'NE', 'SD', 'ST']);
  });
  it('treats partial countries as gaps but not fully online ones', () => {
    const gaps = digitalGapCountries();
    expect(gaps).toContain('CI');
    expect(gaps).toContain('NE');
    expect(gaps).not.toContain('RW');
    expect(gaps).not.toContain('KE');
    expect(gaps.length).toBe(39);
  });
  it('presents Côte d’Ivoire with the GUDE-PME and the CEPICI', () => {
    expect(deskStructures('CI').map(x => x.name)).toEqual(['GUDE-PME', 'CEPICI']);
    expect(deskStructures('ci').map(x => x.name)).toEqual(['GUDE-PME', 'CEPICI']);
  });
  it('opens the Ivorian desk to the GUDE-PME and the CEPICI, and other countries to their formalization agency', () => {
    expect(deskAgencies('CI')).toEqual(['gude_pme', 'cepici']);
    expect(deskAgencies('sn')).toEqual(['agence_pme']);
    expect(deskAgency('CI')).toBe('gude_pme');
    expect(deskAgency('sn')).toBe('agence_pme');
    const d = { profession: 'agence_pme', organization: 'Agence test', country: 'CI', registrationNumber: 'A-12', phone: '+221700000000', message: '' };
    expect(partnerDraftErrors(d, 'cabinet')).toEqual([NOT_CI_MESSAGE]);
    expect(partnerDraftErrors({ ...d, country: 'SN' }, 'cabinet')).toEqual([]);
    expect(partnerDraftErrors({ ...d, profession: 'gude_pme', country: 'SN' }, 'cabinet')).toEqual([CI_ONLY_MESSAGE]);
    expect(partnerDraftErrors({ ...d, profession: 'cepici', country: 'SN' }, 'cabinet')).toEqual([CI_ONLY_MESSAGE]);
    expect(partnerDraftErrors({ ...d, profession: 'cepici', country: 'CI' }, 'cabinet')).toEqual([]);
  });
  it('presents an official structure for every country, advanced or not', () => {
    const missing = COUNTRIES.filter(c => deskStructures(c.code).length === 0).map(c => c.code);
    expect(missing).toEqual([]);
    for (const c of COUNTRIES) for (const x of deskStructures(c.code)) expect(x.url, c.code).toMatch(/^https?:\/\//);
    expect(deskStructures('RW')[0]!.name).toContain('RDB');
  });
});
