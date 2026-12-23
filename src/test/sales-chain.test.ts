import { describe, expect, it } from 'vitest';
import { convertError, invoiceCarnetError, invoiceCarnetLink, isQuote, linkedInvoiceIds, quoteExpired, quoteFieldError, quoteReference } from '@/one/salesChain';
import { validateData } from '@/one/engineBase.server';
import { recordStatusLabel } from '@/one/reviewStatus';

const INV = '11111111-2222-4333-8444-555555555555';
const sale = (id: string, clientRef: string) => ({ id, clientRef, kind: 'SALE' as const, cancelsId: null });
const cancel = (id: string, target: string) => ({ id, clientRef: `c-${id}-000000`, kind: 'CANCEL' as const, cancelsId: target });

describe('devis → facture → carnet (FAC-02)', () => {
  it('un devis garde son propre numéro daté et ne prend jamais de numéro de facture', () => {
    expect(quoteReference(INV, '2026-12-23T10:00:00Z')).toBe('DEV-20261223-111111');
    const q = validateData('invoices', { client: 'Awa', quantity: 3, unitPrice: 4500, docType: 'QUOTE', validUntil: '2027-01-15' });
    expect(isQuote(q)).toBe(true);
    expect(q['amount']).toBe(13500);
    expect(recordStatusLabel({ kind: 'invoices', status: 'DRAFT', data: q })).toBe('Devis — pas encore accepté');
  });
  it('champs du devis : type fermé, date valide, jamais un avoir, pas de bascule en facture par modification', () => {
    expect(quoteFieldError({ docType: 'INVOICE' })).toBeTruthy();
    expect(quoteFieldError({ docType: 'QUOTE', validUntil: '15/01/2027' })).toBeTruthy();
    expect(quoteFieldError({ validUntil: '2027-01-15' })).toBeTruthy();
    expect(quoteFieldError({ docType: 'QUOTE', creditFor: INV })).toBeTruthy();
    expect(quoteFieldError({ client: 'Awa' }, { docType: 'QUOTE' })).toBeTruthy();
    expect(quoteFieldError({ docType: 'QUOTE', validUntil: '' })).toBeNull();
    expect(() => validateData('invoices', { client: 'Awa', quantity: 1, unitPrice: 1000, convertedTo: INV })).toThrow();
    expect(quoteExpired({ validUntil: '2026-12-22' }, '2026-12-23')).toBe(true);
    expect(quoteExpired({ validUntil: '2026-12-23' }, '2026-12-23')).toBe(false);
  });
  it('seconde conversion bloquée ; une facture ne se convertit pas', () => {
    expect(convertError({ status: 'DRAFT', data: { docType: 'QUOTE' } })).toBeNull();
    expect(convertError({ status: 'DRAFT', data: { docType: 'QUOTE', convertedTo: INV, convertedReference: 'FAC-2026-000007' } })).toContain('FAC-2026-000007');
    expect(convertError({ status: 'DRAFT', data: { client: 'Awa' } })).toBeTruthy();
  });
  it('une facture validée entre une seule fois dans le carnet ; après annulation de la vente, elle peut y revenir sous une autre référence', () => {
    const issued = { status: 'APPROVED', data: { client: 'Awa' } };
    const none = invoiceCarnetLink([], INV);
    expect(none.nextRef).toBe(`inv-${INV}`);
    expect(invoiceCarnetError(issued, 17500, none)).toBeNull();
    const once = invoiceCarnetLink([sale('s1', `inv-${INV}`)], INV);
    expect(invoiceCarnetError(issued, 17500, once)).toBe('Cette facture est déjà dans le carnet.');
    const again = invoiceCarnetLink([sale('s1', `inv-${INV}`), cancel('c1', 's1')], INV);
    expect(again.active).toBeNull();
    expect(again.nextRef).toBe(`inv-${INV}-2`);
    expect(invoiceCarnetError(issued, 17500, again)).toBeNull();
  });
  it('ni devis, ni brouillon, ni avoir, ni facture entièrement annulée par un avoir dans le carnet', () => {
    const none = invoiceCarnetLink([], INV);
    expect(invoiceCarnetError({ status: 'DRAFT', data: { docType: 'QUOTE' } }, 1000, none)).toBeTruthy();
    expect(invoiceCarnetError({ status: 'DRAFT', data: {} }, 1000, none)).toBeTruthy();
    expect(invoiceCarnetError({ status: 'APPROVED', data: { creditFor: INV } }, 1000, none)).toBeTruthy();
    expect(invoiceCarnetError({ status: 'APPROVED', data: {} }, 0, none)).toBeTruthy();
    // FAC-05 : avoir de 2 000 sur 17 500 → la vente écrite vaut 15 500.
    expect(invoiceCarnetError({ status: 'APPROVED', data: {} }, 17500 - 2000, none)).toBeNull();
  });
  it('factures déjà dans le carnet : listées une fois, sans les ventes annulées ni les ventes ordinaires', () => {
    const other = '99999999-2222-4333-8444-555555555555';
    expect(linkedInvoiceIds([sale('s1', `inv-${INV}`), sale('s2', 'A7-000001'), sale('s3', `inv-${other}`), cancel('c1', 's3')])).toEqual([INV]);
  });
});
