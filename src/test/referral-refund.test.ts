import { describe, expect, it } from 'vitest';
import { referralRewardStarted } from '../one/payments';

const NOW = Date.parse('2026-11-27T12:00:00Z');
const d = (n: number) => new Date(NOW + n * 864e5).toISOString();
const pay = (id: string, at: string) => ({ id, product: 'TPE', status: 'PAID', created_at: at, paid_at: at });

describe('Mois offert au parrain retiré après remboursement', () => {
  it('pas encore commencé (placé après le mois payé en cours) : retirable', () => {
    expect(referralRewardStarted([pay('p', d(-10)), pay('ref', d(-2))], 'ref', NOW)).toBe(false);
  });
  it('déjà commencé : gardé', () => {
    expect(referralRewardStarted([pay('ref', d(-5))], 'ref', NOW)).toBe(true);
  });
  it('commencé après la fin du mois précédent : gardé', () => {
    expect(referralRewardStarted([pay('p', d(-40)), pay('ref', d(-35))], 'ref', NOW)).toBe(true);
  });
});
