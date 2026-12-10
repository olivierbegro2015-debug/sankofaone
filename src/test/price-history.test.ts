import { describe, expect, it } from 'vitest';
import { historyGaps, currentFromHistory } from '@/one/priceHistory';
describe('historique des tarifs', () => {
  it('chaque prix serveur a sa ligne d’historique', () => { expect(historyGaps()).toEqual([]); });
  it('le tarif annuel TPE en vigueur est 50 000 FCFA', () => { expect(currentFromHistory('TPE_AN')).toBe(50_000); });
});
