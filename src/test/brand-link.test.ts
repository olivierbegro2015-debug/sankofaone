import { describe, expect, it } from 'vitest';
import { brandHref, publicNavHref } from '@/one/v5/Shell';

describe('logo Sankofa One', () => {
  it('opens the page of the client’s country', () => {
    expect(brandHref('NG')).toBe('/pays/ng');
    expect(brandHref('CI')).toBe('/pays/ci');
  });
});

describe('menu public', () => {
  it('« Accueil » et « Pays » restent sur le pays affiché, pas la Côte d’Ivoire', () => {
    expect(publicNavHref('home', 'SN')).toBe('/pays/sn');
    expect(publicNavHref('countries', 'BJ')).toBe('/pays/bj');
    expect(publicNavHref('partner', 'GA')).toBe('/partenaires?pays=ga');
  });
});
