import { describe, expect, it } from 'vitest';
import { CASHIER_KINDS, MAX_CASHIERS_PER_BUSINESS, cashierGrantError, cashierOpError } from '@/one/cashier';
import { KINDS, type OpInput } from '@/one/carnet';

const op = (patch: Partial<OpInput>): OpInput => ({ clientRef: 'ref-000001', kind: 'SALE', opDate: '2026-12-23', amount: 1000, ...patch });

describe('rôle caissier — règles (IAM-01)', () => {
  it('quatre opérations de caisse seulement ; aucune annulation', () => {
    expect([...CASHIER_KINDS].sort()).toEqual(['CLOSE', 'EXPENSE', 'SALE', 'SETTLEMENT']);
    for (const kind of KINDS) expect(cashierOpError(op({ kind }), '2026-12-23', '2026-12-24') === null).toBe(CASHIER_KINDS.includes(kind));
  });
  it('journée en cours seulement (le lendemain UTC est accepté pour les saisies du soir)', () => {
    expect(cashierOpError(op({ opDate: '2026-12-24' }), '2026-12-23', '2026-12-24')).toBeNull();
    expect(cashierOpError(op({ opDate: '2026-12-22' }), '2026-12-23', '2026-12-24')?.field).toBe('opDate');
  });
  it('jamais la banque', () => {
    expect(cashierOpError(op({ received: { CASH: 500, BANK: 500 } }), '2026-12-23', '2026-12-24')?.field).toBe('received');
    expect(cashierOpError(op({ kind: 'SETTLEMENT', account: 'BANK' }), '2026-12-23', '2026-12-24')?.field).toBe('account');
    expect(cashierOpError(op({ received: { CASH: 500, MOBILE: 500 } }), '2026-12-23', '2026-12-24')).toBeNull();
  });
  it('nomination : compte confirmé, pas déjà membre, pas soi-même, trois caissiers au plus ; même phrase pour un compte inconnu ou déjà membre', () => {
    expect(cashierGrantError(true, false, false, 0)).toBeNull();
    expect(cashierGrantError(true, false, false, MAX_CASHIERS_PER_BUSINESS)).toContain('Maximum 3');
    const unknown = cashierGrantError(false, false, false, 0);
    expect(unknown).toBeTruthy();
    expect(cashierGrantError(true, true, false, 0)).toBe(unknown);
    expect(cashierGrantError(true, false, true, 0)).toBe(unknown);
  });
});
