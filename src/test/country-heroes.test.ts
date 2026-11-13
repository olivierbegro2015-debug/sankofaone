import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '@/one/countries';
import { heroImageFor } from '@/one/v5/V31';

describe('photo d’accueil par pays', () => {
  const ci = heroImageFor('CI');
  it('la Côte d’Ivoire garde sa photo d’origine', () => {
    expect(ci).toContain('v5-hero-entrepreneure');
  });
  it('chaque autre pays a sa propre photo', () => {
    const others = COUNTRIES.filter(c => c.code !== 'CI');
    const missing = others.filter(c => !heroImageFor(c.code).includes(`hero-${c.code.toLowerCase()}`)).map(c => c.code);
    expect(missing).toEqual([]);
    expect(new Set(others.map(c => heroImageFor(c.code))).size).toBe(others.length);
  });
});
