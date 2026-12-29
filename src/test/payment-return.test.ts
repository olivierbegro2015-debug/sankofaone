import { describe, expect, it } from 'vitest';
import { paymentBaseUrl } from '@/one/publicUrl';
import { paymentReturn } from '@/one/paymentReturn';

// Olivier, 29 déc. : après paiement, le client revient sur sankofaone.com.
describe('payment return address', () => {
  it('sends the other addresses of the site back to sankofaone.com', () => {
    expect(paymentBaseUrl('https://sankofaone.lovable.app')).toBe('https://sankofaone.com');
    expect(paymentBaseUrl('https://www.sankofaone.com/')).toBe('https://sankofaone.com');
    expect(paymentBaseUrl('https://sankofaone.com')).toBe('https://sankofaone.com');
  });
  it('refuses a missing or preview address', () => {
    expect(paymentBaseUrl('')).toBeNull();
    expect(paymentBaseUrl('http://sankofaone.com')).toBeNull();
    expect(paymentBaseUrl('https://id-preview--abc.lovable.app')).toBeNull();
  });
  it('reads what the payment page sent back', () => {
    expect(paymentReturn('?paiement=SNK123')).toBe('done');
    expect(paymentReturn('?paiement=echec')).toBe('failed');
    expect(paymentReturn('?paiement=annule')).toBe('failed');
    expect(paymentReturn('?offre=TPE')).toBeNull();
  });
});
