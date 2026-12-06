import { describe, expect, it } from 'vitest';
import { offerPrice } from '@/one/pricing2027';
import { PAYABLE } from '@/one/payments';

describe('prix affichés = montants payés', () => {
  it('TPE et PME, mois et année', () => {
    expect(offerPrice('TPE', 'monthly')).toBe(PAYABLE.TPE.amount);
    expect(offerPrice('PME', 'monthly')).toBe(PAYABLE.PME.amount);
    expect(offerPrice('TPE', 'annual')).toBe(PAYABLE.TPE_AN.amount);
    expect(offerPrice('PME', 'annual')).toBe(PAYABLE.PME_AN.amount);
  });
});
