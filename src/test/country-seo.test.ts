import { describe, expect, it } from 'vitest';
import { countryHeadline, countryPageMeta } from '@/one/countrySeo';

describe('country page title in the official language', () => {
  it('French for Côte d’Ivoire, without a wrong « au » preposition', () => {
    const m = countryPageMeta('CI', 'Côte d’Ivoire');
    expect(m.title).toBe('Créer une entreprise en Côte d’Ivoire | Sankofa One');
    expect(m.description).not.toMatch(/\bau Côte/);
  });
  it('French prepositions for Senegal, Comoros, Madagascar', () => {
    expect(countryPageMeta('SN', 'Sénégal').title).toBe('Créer une entreprise au Sénégal | Sankofa One');
    expect(countryPageMeta('KM', 'Comores').title).toBe('Créer une entreprise aux Comores | Sankofa One');
    expect(countryPageMeta('MG', 'Madagascar').title).toBe('Créer une entreprise à Madagascar | Sankofa One');
  });
  it('English for Liberia and Nigeria', () => {
    expect(countryPageMeta('LR', 'Liberia').title).toBe('Start a business in Liberia | Sankofa One');
    expect(countryPageMeta('NG', 'Nigeria').description).toMatch(/^Start your business in Nigeria: free simulator/);
  });
  it('Portuguese for Angola, Arabic for Egypt', () => {
    expect(countryPageMeta('AO', 'Angola').title).toBe('Criar uma empresa em Angola | Sankofa One');
    const eg = countryPageMeta('EG', 'Égypte');
    expect(eg.lang).toBe('ar');
    expect(eg.title).toContain('مصر');
  });
  it('headline names the country', () => {
    expect(countryHeadline('CI', 'Côte d’Ivoire', 'fr')).toBe('Crée ton entreprise en Côte d’Ivoire');
    expect(countryHeadline('ML', 'Mali', 'fr')).toBe('Crée ton entreprise au Mali');
  });
});
