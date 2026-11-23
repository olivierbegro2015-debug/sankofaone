import { describe, expect, it } from 'vitest';
import { serviceLevel } from './serviceLevel';
import { COUNTRIES } from './countries';

describe('service level per country', () => {
  it('every country with a confirmed authority and an official list works like Côte d’Ivoire (49 countries)', () => {
    const exec = COUNTRIES.filter(c => serviceLevel(c.code).tier === 'EXECUTION').map(c => c.code);
    expect(exec).toHaveLength(49);
    for (const c of ['CI', 'SN', 'CM', 'GH', 'NG', 'MA', 'KE']) expect(serviceLevel(c).tier).toBe('EXECUTION');
    expect(COUNTRIES.some(c => serviceLevel(c.code).tier === 'ACCOMPAGNEMENT')).toBe(false);
  });
  it('countries whose national list has no official source stay at information', () => {
    for (const c of ['SD', 'LY', 'DZ', 'BW', 'ER']) expect(serviceLevel(c).tier).toBe('INFORMATION');
  });
  it('execution and accompaniment offer filing online or in person; information never promises filing', () => {
    for (const c of ['CI', 'SN', 'GH']) expect(serviceLevel(c).does).toContain('Dépôt accompagné selon les règles du pays');
    for (const c of ['SD', 'LY', 'DZ', 'BW', 'ER']) expect(serviceLevel(c).does.join(' ')).not.toMatch(/Dépôt|préparation/i);
    const promise = 'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.';
    expect(serviceLevel('CI').summary).toBe(promise);
    expect(serviceLevel('SN').summary).toBe(promise);
    expect(serviceLevel('CI').doesNot.join(' ')).not.toMatch(/Pas de dépôt/);
  });
  it('Sankofa One handles physical or digital filing and no longer lists expert appointments', () => {
    expect(serviceLevel('SN').does).toContain('Dépôt accompagné selon les règles du pays');
    expect(serviceLevel('SN').does).toContain('Actes juridiques locaux générés automatiquement');
    expect(serviceLevel('SN').does.join(' ')).not.toMatch(/Rendez-vous/);
  });

  it('never promises an automatic filing in any country (V4.1: filing is always assisted)', () => {
    for (const c of ['CI', 'SN', 'GH', 'NG', 'KE', 'DZ', 'SD']) for (const line of serviceLevel(c).does) expect(line).not.toMatch(/Dépôt automatique/);
  });
});
