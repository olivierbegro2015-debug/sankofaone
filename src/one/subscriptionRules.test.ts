import { describe, it, expect } from 'vitest';
import { activePlan, SUBSCRIPTION_DAYS } from './payments';

const now = Date.parse('2026-11-13T10:00:00Z');
const day = 864e5;
const at = (daysAgo: number) => new Date(now - daysAgo * day).toISOString();

describe('abonnement (REC-019, REC-035)', () => {
  it('un paiement en attente n’ouvre aucun module', () => {
    expect(activePlan([{ product: 'PME', status: 'PENDING', created_at: at(1) }], now)).toBeNull();
  });
  it('PME l’emporte sur TPE quand les deux sont actifs', () => {
    expect(activePlan([{ product: 'TPE', status: 'PAID', created_at: at(2) }, { product: 'PME', status: 'PAID', created_at: at(5) }], now)).toBe('PME');
  });
  it('un abonnement expiré ne donne plus accès', () => {
    expect(activePlan([{ product: 'PME', status: 'PAID', created_at: at(SUBSCRIPTION_DAYS + 4) }], now)).toBeNull(); // Lot E : après les 3 jours de grâce
  });
});
