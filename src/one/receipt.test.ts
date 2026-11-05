import { describe, expect, it } from 'vitest';
import { normalizeReceipt } from './receipt';

describe('lecture de reçu', () => {
  it('garde une proposition valide', () => {
    const r = normalizeReceipt({ readable: true, amount: 11800, date: '2026-11-02', merchant: 'Orange CI', category: 'TELECOM', payment: 'MOBILE_MONEY', vatIncluded: true }, '2026-11-05');
    expect(r).toEqual({ readable: true, amount: 11800, date: '2026-11-02', merchant: 'Orange CI', kind: 'TELECOM', pay: '585', vatIncluded: true });
  });
  it('n’invente rien : montant, date future et catégorie inconnue sont écartés', () => {
    const r = normalizeReceipt({ readable: true, amount: -5, date: '2027-01-01', category: 'SALE_GOODS', payment: 'CRYPTO' }, '2026-11-05');
    expect(r.amount).toBeNull();
    expect(r.date).toBe('');
    expect(r.kind).toBe('OTHER_EXPENSE');
    expect(r.pay).toBe('');
  });
});
