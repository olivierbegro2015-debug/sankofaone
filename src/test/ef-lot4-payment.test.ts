// États financiers lot 4 : prix approuvés par Olivier (20 nov. 2026) et moment du paiement.
import { describe, expect, it } from 'vitest';
import { EF_CORRECTIONS_INCLUDED, EF_PRICES, efPaymentBlocker } from '@/one/financialStatements';
import { SWITCHES } from '@/one/switches';

const ok = { isOwner: true, paymentsOpen: true, status: 'PRECONTROLE', paid: false, blocking: 0, versions: 1 };

describe('paiement unique des états financiers', () => {
  it('système minimal 75 000 FCFA, système normal 150 000 FCFA', () => {
    expect(EF_PRICES.SMT.amount).toBe(75_000);
    expect(EF_PRICES.NORMAL.amount).toBe(150_000);
  });
  it('une série de corrections comprise', () => expect(EF_CORRECTIONS_INCLUDED).toBe(1));
  it('paiement fermé par défaut', () => expect(SWITCHES.ef_payments.default).toBe(false));
  it('payable seulement après les contrôles et des états produits', () => {
    expect(efPaymentBlocker(ok)).toBe('');
    expect(efPaymentBlocker({ ...ok, blocking: 1 })).not.toBe('');
    expect(efPaymentBlocker({ ...ok, versions: 0 })).not.toBe('');
  });
  it('jamais deux fois, jamais un dossier annulé, jamais sans le dirigeant ni interrupteur', () => {
    expect(efPaymentBlocker({ ...ok, paid: true })).not.toBe('');
    expect(efPaymentBlocker({ ...ok, status: 'ANNULE' })).not.toBe('');
    expect(efPaymentBlocker({ ...ok, isOwner: false })).not.toBe('');
    expect(efPaymentBlocker({ ...ok, paymentsOpen: false })).not.toBe('');
  });
});
