import { describe, expect, it } from 'vitest';
import { fneFieldError, fneReadiness, isNcc, toFnePayload } from '@/one/eInvoice';

const base = { client: 'Boutique Awa', description: 'Conseil', quantity: 2, unitPrice: 50000, fneTemplate: 'B2C', fnePaymentMethod: 'mobile-money', fneVatType: 'TVA', fnePointOfSale: 'Cocody', fneEstablishment: 'Siège' };

describe('FNE electronic invoice (Côte d’Ivoire)', () => {
  it('requires the client NCC as 7 digits and one capital letter', () => {
    expect(isNcc('1234567A')).toBe(true);
    expect(isNcc('1234567 A')).toBe(false);
    expect(isNcc('123456A')).toBe(false);
    expect(isNcc('1234567a')).toBe(false);
  });
  it('is ready only when every DGI field is filled', () => {
    expect(fneReadiness(base).ready).toBe(true);
    expect(fneReadiness({ ...base, fnePointOfSale: '' }).ready).toBe(false);
  });
  it('requires the NCC for a B2B client', () => {
    expect(fneReadiness({ ...base, fneTemplate: 'B2B' }).ready).toBe(false);
    expect(fneReadiness({ ...base, fneTemplate: 'B2B', fneClientNcc: '1234567A' }).ready).toBe(true);
  });
  it('only accepts the official DGI lists', () => {
    expect(fneFieldError({ fneVatType: 'TVA18' })).toBeTruthy();
    expect(fneFieldError({ fnePaymentMethod: 'bitcoin' })).toBeTruthy();
    expect(fneFieldError({ fneTemplate: 'B2X' })).toBeTruthy();
    expect(fneFieldError(base)).toBeNull();
  });
  it('builds the DGI sale request with the unit price before tax', () => {
    const p = toFnePayload(base, 'FAC-2026-ABCD1234');
    expect(p.invoiceType).toBe('sale');
    expect(p.isRne).toBe(false);
    expect(p.items[0]).toMatchObject({ taxes: ['TVA'], quantity: 2, amount: 50000, reference: 'FAC-2026-ABCD1234' });
    expect(p.clientNcc).toBeUndefined();
  });
});
