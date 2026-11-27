import { describe, it, expect } from 'vitest';
import { localizeLegalText } from '@/one/nationalLaw';
import { cepiciFormatCountry, formatFormsForRoute } from '@/one/cepiciFormat';
describe('Burkina Faso : guichet CEFORE', () => {
  it('le guichet ivoirien devient le CEFORE', () => expect(localizeLegalText('déposé au CEPICI', 'BF')).toBe('déposé au CEFORE'));
  it('pas de « de le Burkina Faso »', () => expect(localizeLegalText('territoire de la République de Côte d’Ivoire', 'BF')).toBe('territoire du Burkina Faso'));
  it('statuts SARL produits, DSV privée non produite', () => { expect(cepiciFormatCountry('BF')).toBe(true); const f = formatFormsForRoute('SARL_SSP_MIXTE', 'BF'); expect(f).toContain('STATUTS_SARL_MIXTE'); expect(f).not.toContain('DSV'); });
});
