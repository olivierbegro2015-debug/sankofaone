import { describe, expect, it } from 'vitest';
import { parseVatPercent, vatOf, withVat } from '@/one/vat';
import { sankofaVat } from '@/one/simulator';

describe('TVA réglable par pays', () => {
  it('0 % par défaut : aucun supplément', () => {
    expect(sankofaVat(35_000)).toBe(0);
    expect(withVat(5_000, 0)).toBe(5_000);
  });
  it('18 % ajoutés au prix après remise, arrondis à l’unité', () => {
    expect(withVat(35_000, 1800)).toBe(41_300);
    expect(withVat(4_500, 1800)).toBe(5_310); // 5 000 − 10 % parrainage
    expect(vatOf(3_333, 1800)).toBe(600);
  });
  it('saisie du taux bornée à 0–50 %', () => {
    expect(parseVatPercent('18')).toBe(1800);
    expect(parseVatPercent('18,5 %')).toBe(1850);
    expect(parseVatPercent('0')).toBe(0);
    expect(parseVatPercent('60')).toBeNull();
    expect(parseVatPercent('-1')).toBeNull();
    expect(parseVatPercent('abc')).toBeNull();
  });
});
