import { describe, it, expect } from 'vitest';
import { creditNoteError, invoiceReference } from '@/one/invoiceNumber';
describe('numérotation des factures', () => {
  it('suit l’ordre chronologique', () => { expect(invoiceReference(2026, 1)).toBe('FAC-2026-000001'); expect(invoiceReference(2026, 42)).toBe('FAC-2026-000042'); });
  it('refuse un numéro nul', () => expect(() => invoiceReference(2026, 0)).toThrow());
  it('un avoir a son propre préfixe', () => expect(invoiceReference(2026, 3, true)).toBe('AV-2026-000003'));
  it('avoir seulement sur une facture validée', () => expect(creditNoteError({ status: 'DRAFT', amount: 1000, isCredit: false }, 500)).not.toBeNull());
  it('avoir jamais supérieur à la facture', () => { expect(creditNoteError({ status: 'APPROVED', amount: 1000, isCredit: false }, 1001)).not.toBeNull(); expect(creditNoteError({ status: 'APPROVED', amount: 1000, isCredit: false }, 1000)).toBeNull(); });
  it('pas d’avoir sur un avoir', () => expect(creditNoteError({ status: 'APPROVED', amount: 1000, isCredit: true }, 10)).not.toBeNull());
});
