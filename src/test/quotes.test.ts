import { describe, expect, it } from 'vitest';
import { OSC_CATEGORIES, type OscCategory } from '@/one/osc';
import { OSC_MINIMUM_FEES, quoteAmountError, quoteFloor, quoteRequiredForm, quoteReference } from '@/one/quotes';
import { SERVICES_2027 } from '@/one/pricing2027';

describe('devis : associations, OSC et formes sans prix (cahier du 30 déc.)', () => {
  it('jamais de prix générique pour une association, une ONG, une fondation, une SCI ou une forme inconnue', () => {
    for (const f of ['ASSOCIATION', 'ONG', 'FONDATION', 'SCI', '', 'XYZ']) expect(quoteRequiredForm(f), f).toBe(true);
    for (const f of ['EI', 'SARL', 'SARLU', 'SAS', 'SASU', 'SA', 'GIE', 'SCOOPS', 'COOP-CA', 'SUCCURSALE', 'BUREAU_REP', 'FILIALE_ETR', 'ENTREPRENANT']) expect(quoteRequiredForm(f), f).toBe(false);
  });
  it('12 catégories, plancher de 200 000 FCFA, prix validés par Olivier', () => {
    expect(Object.keys(OSC_MINIMUM_FEES).sort()).toEqual(Object.keys(OSC_CATEGORIES).sort());
    for (const c of Object.keys(OSC_CATEGORIES) as OscCategory[]) expect(OSC_MINIMUM_FEES[c]).toBeGreaterThanOrEqual(200_000);
    expect(OSC_MINIMUM_FEES.association).toBe(200_000);
    expect(OSC_MINIMUM_FEES.ong_nationale).toBe(300_000);
    expect(OSC_MINIMUM_FEES.fondation_rup).toBe(600_000);
    expect(SERVICES_2027.FORM_ASSOC.amount).toBe(200_000);
  });
  it('le minimum suit le type choisi et la forme de l’entreprise', () => {
    expect(quoteFloor('ASSOCIATION')).toBe(200_000);
    expect(quoteFloor('ASSOCIATION', 'confederation')).toBe(450_000);
    expect(quoteFloor('FONDATION', 'association')).toBe(500_000);
    expect(quoteFloor('SCI')).toBe(0);
  });
  it('un devis sous le minimum est refusé', () => {
    expect(quoteAmountError(20_000, 200_000)).toMatch(/inférieur/);
    expect(quoteAmountError(200_000, 200_000)).toBeNull();
    expect(quoteAmountError(1.5, 0)).not.toBeNull();
  });
  it('la référence reste la même pour la même demande', () => {
    expect(quoteReference('0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0')).toBe('DEV-0F1E2D3C4B');
  });
});
