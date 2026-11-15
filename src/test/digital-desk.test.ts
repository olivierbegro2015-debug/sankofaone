import { describe, expect, it } from 'vitest';
import { DIGITAL_DESK, codesByLevel, digitalGapCountries } from '@/one/digitalDesk';
import { COUNTRIES } from '@/one/countries';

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
});
