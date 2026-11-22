import { describe, expect, it } from 'vitest';
import { arrivalCountry } from '@/one/countryChoice';

const allowed = (c: string) => ['CI', 'SN', 'NG', 'KE'].includes(c);

describe('pays d’arrivée sur l’accueil', () => {
  it('ouvre le pays détecté quand le visiteur n’a rien choisi', () => {
    expect(arrivalCountry({ detected: 'SN' }, allowed)).toBe('SN');
  });
  it('le pays choisi dans le menu l’emporte sur le pays détecté', () => {
    expect(arrivalCountry({ chosen: 'ke', detected: 'SN' }, allowed)).toBe('KE');
  });
  it('ignore un choix hors des pays Sankofa One et revient au pays détecté', () => {
    expect(arrivalCountry({ chosen: 'FR', detected: 'NG' }, allowed)).toBe('NG');
  });
  it('Côte d’Ivoire quand le pays est inconnu', () => {
    expect(arrivalCountry({}, allowed)).toBe('CI');
  });
});

describe('redirection immédiate de l’accueil', async () => {
  const { homeRedirectScript } = await import('@/routes/index');
  const run = (geo: string | null, choice: string | null) => {
    let target = '';
    const store: Record<string, string> = choice ? { 'sankofa.countryChoice': choice } : {};
    const localStorage = { length: Object.keys(store).length, key: (i: number) => Object.keys(store)[i] ?? null, getItem: (k: string) => store[k] ?? null };
    const sessionStorage = { getItem: () => null };
    const location = { pathname: '/', search: '', hash: '', replace: (u: string) => { target = u; } };
    const win = { top: null as unknown };
    win.top = win;
    new Function('window', 'location', 'localStorage', 'sessionStorage', homeRedirectScript(geo))(win, location, localStorage, sessionStorage);
    return target;
  };
  it('ouvre le pays détecté', () => { expect(run('SN', null)).toBe('/pays/sn'); });
  it('garde le pays choisi plutôt que le pays détecté', () => { expect(run('SN', 'KE')).toBe('/pays/ke'); });
});
