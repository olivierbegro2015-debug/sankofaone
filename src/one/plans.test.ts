import { describe, it, expect } from 'vitest';
import { PLANS, PAYABLE } from './payments';
describe('abonnements', () => {
  it('TPE 5 000 FCFA', () => { expect(PLANS[0].amount).toBe(5000); expect(PAYABLE.TPE.amount).toBe(5000); });
  it('PME 15 000 FCFA', () => { expect(PLANS[1].amount).toBe(15000); expect(PAYABLE.PME.amount).toBe(15000); });
});
