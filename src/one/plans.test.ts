import { describe, it, expect } from 'vitest';
import { PLANS, PAYABLE } from './payments';
describe('abonnements', () => {
  it('TPE 5 000 FCFA', () => { expect(PLANS[0].amount).toBe(5000); expect(PAYABLE.TPE.amount).toBe(5000); });
  it('PME 15 000 FCFA', () => { expect(PLANS[1].amount).toBe(15000); expect(PAYABLE.PME.amount).toBe(15000); });
});
import { quote } from './simulator';
describe('options formalisation', () => {
  it('le simulateur ne propose plus la domiciliation', () => { expect(quote('SARL', { monthlyRent: 100000 }).lines.some(x => x.label.startsWith('Domiciliation'))).toBe(false); });
  it('code import-export : 30 000 FCFA sur demande', () => { expect(quote('SARL', { importExport: true }).lines.find(x => x.label === 'Code import-export')?.amount).toBe(30000); });
  it('pas de code import-export par défaut', () => { expect(quote('SARL', {}).lines.some(x => x.label === 'Code import-export')).toBe(false); });
});
