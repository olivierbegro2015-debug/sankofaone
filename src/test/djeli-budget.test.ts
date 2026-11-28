import { describe, it, expect } from 'vitest';
import { budgetLevel, estimateSpendUsd } from '../one/djeliBudget';
describe('plafond Djeli 350 USD (alerte seulement)', () => {
  it('sous 80 % : rien', () => expect(budgetLevel(279.99)).toBe('OK'));
  it('à 80 % : alerte', () => expect(budgetLevel(280)).toBe('ALERT_80'));
  it('à 100 % : alerte de dépassement', () => expect(budgetLevel(350)).toBe('ALERT_100'));
  it('sans tarif réel : coût inconnu, jamais inventé', () => { expect(estimateSpendUsd({ input: 1e6, output: 1e6 }, null)).toBeNull(); expect(budgetLevel(null)).toBe('UNKNOWN'); });
  it('calcul depuis les jetons', () => expect(estimateSpendUsd({ input: 2e6, output: 1e6 }, { inputPerMillion: 1, outputPerMillion: 4 })).toBe(6));
});
