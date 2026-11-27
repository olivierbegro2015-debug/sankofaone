import { describe, it, expect } from 'vitest';
import { invoiceReference } from '@/one/invoiceNumber';
describe('numérotation des factures', () => {
  it('suit l’ordre chronologique', () => { expect(invoiceReference(2026, 1)).toBe('FAC-2026-000001'); expect(invoiceReference(2026, 42)).toBe('FAC-2026-000042'); });
  it('refuse un numéro nul', () => expect(() => invoiceReference(2026, 0)).toThrow());
});
