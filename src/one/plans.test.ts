import { describe, it, expect } from 'vitest';
import { PLANS, PAYABLE } from './payments';
describe('abonnements', () => {
  it('TPE 5 000 FCFA', () => { expect(PLANS[0].amount).toBe(5000); expect(PAYABLE.TPE.amount).toBe(5000); });
  it('PME 15 000 FCFA', () => { expect(PLANS[1].amount).toBe(15000); expect(PAYABLE.PME.amount).toBe(15000); });
});
import { quote } from './simulator';
describe('domiciliation', () => {
  it('25 000 FCFA par mois sur 6 mois = 150 000', () => { const l = quote('SARL', { domiciliationMonths: 6 }).lines.find(x => x.label.startsWith('Domiciliation')); expect(l?.amount).toBe(150000); });
  it('durée hors 3/6/12 ignorée', () => { expect(quote('SARL', { domiciliationMonths: 5 }).lines.some(x => x.label.startsWith('Domiciliation'))).toBe(false); });
});
