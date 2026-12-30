import { describe, it, expect } from 'vitest';
import { OSC_FLOORS, isOscForm } from '../one/oscPricing';
import { formalizationFee } from '../one/simulator';
import { SERVICES_2027 } from '../one/pricing2027';
import { waveStatus } from '../one/wave';

describe('Tarification des OSC', () => {
  it('aligne les douze catégories, les formes et les offres', () => {
    expect(Object.keys(OSC_FLOORS)).toHaveLength(12);
    for (const form of [...Object.keys(OSC_FLOORS), 'ASSOCIATION', 'ONG', 'FONDATION']) {
      expect(isOscForm(form)).toBe(true);
      expect(formalizationFee(form)).toBe(200000);
    }
    expect(SERVICES_2027.FORM_ASSOC.amount).toBe(200000);
    expect(formalizationFee('EI')).toBe(20000);
    expect(formalizationFee('SARL')).toBe(35000);
  });
  it('ne valide pas un ancien montant pour une nouvelle réservation', () => {
    for (const amount of [20000, 35000, 100000]) {
      expect(waveStatus({ amount, currency: 'XOF', payment_status: 'succeeded', checkout_status: 'complete' }, 200000)).not.toBe('PAID');
    }
  });
});
