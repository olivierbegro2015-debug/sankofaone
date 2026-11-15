import { describe, expect, it } from 'vitest';
import { fcfa, plainDigits } from '@/one/money';
import { fcfa as simulatorFcfa } from '@/one/simulator';
import { setAppLang, wholeNumber } from '@/one/appI18n';

const samples = [0, 5000, 15000, 20000, 1234567, 2500.5, -8000];

describe('shared amount formatting', () => {
  it('fcfa prints French grouping followed by FCFA', () => {
    expect(fcfa(25000)).toBe('25\u202f000 FCFA');
  });
  it('fcfa matches both formats it replaced', () => {
    for (const n of samples) {
      expect(fcfa(n)).toBe(`${new Intl.NumberFormat('fr-FR').format(n)} FCFA`);
      expect(fcfa(n)).toBe(`${n.toLocaleString('fr-FR')} FCFA`);
    }
  });
  it('the simulator keeps exporting the same fcfa', () => {
    expect(simulatorFcfa).toBe(fcfa);
  });
  it('plainDigits uses ordinary spaces', () => {
    expect(plainDigits(1500000)).toBe('1 500 000');
    for (const n of samples) expect(plainDigits(n)).toBe(n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' '));
  });
  it('wholeNumber rounds in the interface language', () => {
    setAppLang('fr');
    expect(wholeNumber(1234.6)).toBe('1\u202f235');
    setAppLang('en');
    expect(wholeNumber(1234.6)).toBe('1,235');
    setAppLang('fr');
  });
});
