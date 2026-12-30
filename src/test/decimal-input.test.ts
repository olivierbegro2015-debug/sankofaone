import { describe, expect, it } from 'vitest';
import { parseDecimal } from '@/one/decimal';
import { maxLoan, monthlyPayment } from '@/one/pnriCi';

describe('chiffres à virgule et calcul de prêt', () => {
  it('lit « 7,5 » comme 7,5 et « 200 000 » comme deux cent mille', () => {
    expect(parseDecimal('7,5')).toBe(7.5);
    expect(parseDecimal('0.5')).toBe(0.5);
    expect(parseDecimal('200 000')).toBe(200000);
    expect(parseDecimal('1.000.000')).toBe(1000000);
    expect(parseDecimal('abc')).toBe(0);
  });
  it('un taux minuscule donne le même résultat qu’un prêt sans intérêt', () => {
    expect(monthlyPayment(120000, 0.00000000000001, 12)).toBe(10000);
    expect(maxLoan(30000, 0.00000000000001, 12)).toBeGreaterThanOrEqual(119999);
  });
});
