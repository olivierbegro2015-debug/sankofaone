import { describe, expect, it } from 'vitest';
import { activePlan, moduleAllowed } from './payments';
const now = Date.parse('2026-11-04T12:00:00Z');
const paid = (product: string, daysAgo = 1) => ({ product, status: 'PAID', created_at: new Date(now - daysAgo * 864e5).toISOString() });
describe('accès aux modules par abonnement', () => {
  it('sans abonnement, aucun module', () => { const p = activePlan([], now); expect(['manage', 'secure', 'grow'].map(m => moduleAllowed(p, m as never))).toEqual([false, false, false]); });
  it('TPE 5 000 : Gérer seulement', () => { const p = activePlan([paid('TPE')], now); expect(p).toBe('TPE'); expect([moduleAllowed(p, 'manage'), moduleAllowed(p, 'secure'), moduleAllowed(p, 'grow')]).toEqual([true, false, false]); });
  it('PME 15 000 : les 3 modules', () => { const p = activePlan([paid('PME')], now); expect([moduleAllowed(p, 'manage'), moduleAllowed(p, 'secure'), moduleAllowed(p, 'grow')]).toEqual([true, true, true]); });
  it('abonnement expiré après 30 jours et 3 jours de grâce, ou non payé', () => { expect(activePlan([paid('PME', 34)], now)).toBeNull(); expect(activePlan([{ ...paid('PME'), status: 'PENDING' }], now)).toBeNull(); });
});
