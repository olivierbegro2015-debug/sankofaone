import { describe, expect, it } from 'vitest';
import { fiscalDeadlines } from '../one/fiscal';
import { COUNTRIES } from '../one/countries';

describe('calendrier fiscal automatique', () => {
  it('couvre les 54 pays africains', () => expect(COUNTRIES.length).toBe(54));
  it('SARL ivoirienne : déclaration mensuelle le 15 du mois suivant', () => {
    const d = fiscalDeadlines('CI', 'SARL', new Date(Date.UTC(2026, 10, 3)), 1);
    expect(d.find(x => x.key === 'AUTO:CI-MENS:2026-10')?.dueDate).toBe('2026-11-15');
  });
  it('EI ivoirienne : pas de TVA mensuelle société, TEE trimestrielle en janvier', () => {
    const d = fiscalDeadlines('CI', 'EI', new Date(Date.UTC(2026, 10, 3)), 3);
    expect(d.some(x => x.ruleId === 'CI-MENS')).toBe(false);
    expect(d.find(x => x.ruleId === 'CI-TEE')?.dueDate).toBe('2027-01-15');
  });
  it('pays OHADA sans règles nationales : états financiers au 30 juin', () => {
    expect(fiscalDeadlines('CM', 'SAS', new Date(Date.UTC(2026, 4, 1)), 2).map(x => x.dueDate)).toEqual(['2026-06-30']);
  });
  it('pays non configuré : aucune échéance inventée', () => expect(fiscalDeadlines('KE', 'SARL', new Date(), 12)).toEqual([]));
});

import { reminderStep } from '../one/fiscal.server';
import { REMINDER_DAYS } from '../one/fiscal';
describe('rappels du cahier du 17 décembre', () => {
  it('prévoit J−15, J−7 et J−1 pour le 30 juin : 15, 23 et 29 juin', () => {
    expect(REMINDER_DAYS).toEqual([15, 7, 1]);
    for (const [date, expected] of [['2026-06-15', 15], ['2026-06-23', 7], ['2026-06-29', 1]] as const) {
      expect(reminderStep((Date.parse('2026-06-30') - Date.parse(date)) / 86400000)).toBe(expected);
    }
    expect(reminderStep(16)).toBeUndefined();
    expect(reminderStep(-1)).toBeUndefined();
  });
});
