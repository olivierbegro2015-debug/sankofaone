import { describe, expect, it } from 'vitest';
import { countryPageMeta } from '@/one/countrySeo';

describe('country page title in the official language', () => {
  it('French for Côte d’Ivoire, without a wrong « au » preposition', () => {
    const m = countryPageMeta('CI', 'Côte d’Ivoire');
    expect(m.title).toBe('Créer une entreprise en Côte d’Ivoire | Sankofa One');
    expect(m.description).not.toMatch(/\bau Côte/);
  });
  it('English for Liberia and Nigeria', () => {
    expect(countryPageMeta('LR', 'Liberia').title).toBe('Sankofa One Liberia — Start your business');
    expect(countryPageMeta('NG', 'Nigeria').description).toMatch(/^Sankofa One Nigeria: start, manage and grow/);
  });
  it('Portuguese for Angola, Arabic for Egypt', () => {
    expect(countryPageMeta('AO', 'Angola').title).toBe('Sankofa One Angola — Criar a tua empresa');
    const eg = countryPageMeta('EG', 'Égypte');
    expect(eg.lang).toBe('ar');
    expect(eg.title).toContain('مصر');
  });
});
