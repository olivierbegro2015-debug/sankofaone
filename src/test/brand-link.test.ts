import { describe, expect, it, vi } from 'vitest';
import { brandHref, publicNavHref, publicNav, signedInNav } from '@/one/v5/Shell';

describe('logo SANKOFA ONE', () => {
  it('opens the page of the client’s country', () => {
    expect(brandHref('NG')).toBe('/pays/ng');
    expect(brandHref('CI')).toBe('/pays/ci');
  });
});

describe('menu public', () => {
  it('le pays affiché passe au navigateur interne sans devoir recharger la page ni attendre une connexion', () => {
    const navigate = vi.fn(); publicNav('countries', 'MA', navigate);
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/pays/ma');
  });
  it('un compte déjà connecté ouvre directement le bon espace sans une nouvelle page', () => {
    const navigate = vi.fn(); signedInNav('create', 'MA', navigate);
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/?espace=1#create');
  });
  it('« Accueil » et « Pays » restent sur le pays affiché, pas la Côte d’Ivoire', () => {
    expect(publicNavHref('home', 'SN')).toBe('/pays/sn');
    expect(publicNavHref('countries', 'BJ')).toBe('/pays/bj');
    expect(publicNavHref('partner', 'GA')).toBe('/partenaires?pays=ga');
  });
});
