import { describe, expect, it } from 'vitest';
import { countryLoginRedirect, loginHref } from '@/one/loginLink';

describe('connexion sur la page de chaque pays', () => {
  it('ouvre la connexion sur la page du pays, comme pour la Côte d’Ivoire', () => {
    expect(loginHref('SN', 'signin')).toBe('/pays/sn?mode=signin#acces');
    expect(loginHref('ng', 'signup', { offre: 'PME' })).toBe('/pays/ng?mode=signup&offre=PME#acces');
    expect(loginHref('CI', 'signin')).toBe('/pays/ci?mode=signin#acces');
  });
  it('garde la Côte d’Ivoire quand le pays est inconnu', () => {
    expect(loginHref(undefined, 'signin')).toBe('/pays/ci?mode=signin#acces');
    expect(loginHref('XX', 'signin')).toBe('/pays/ci?mode=signin#acces');
  });
  it('renvoie les anciens liens de connexion vers la page du pays choisi', () => {
    expect(countryLoginRedirect('/', '?mode=signin&next=%2Fosc', '#acces', 'SN')).toBe('/pays/sn?mode=signin&next=%2Fosc#acces');
    expect(countryLoginRedirect('/', '?next=%2Flot%2Fabc', '#acces', 'BJ')).toBe('/pays/bj?next=%2Flot%2Fabc#acces');
  });
  it('ne change rien pour la Côte d’Ivoire ni hors connexion', () => {
    expect(countryLoginRedirect('/', '?mode=signin', '#acces', 'CI')).toBeNull();
    expect(countryLoginRedirect('/', '', '', 'SN')).toBeNull();
    expect(countryLoginRedirect('/pays/sn', '?mode=signin', '#acces', 'SN')).toBeNull();
    expect(countryLoginRedirect('/', '?mode=signin', '#acces', undefined)).toBeNull();
  });
});
