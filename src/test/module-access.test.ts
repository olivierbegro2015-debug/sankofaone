import { describe, it, expect } from 'vitest';
import { companyFormed, moduleAccess } from '../one/payments';
describe('accès aux modules', () => {
  it('bloque tant que l’entreprise n’est pas immatriculée, même abonné PME', () => {
    expect(companyFormed([{ kind: 'formalizations', status: 'DEPOSIT_REPORTED' }])).toBe(false);
    expect(moduleAccess(false, 'PME', 'manage')).toBe('company');
  });
  it('exige ensuite un abonnement', () => {
    expect(companyFormed([{ kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' }])).toBe(true);
    expect(moduleAccess(true, null, 'manage')).toBe('plan');
    expect(moduleAccess(true, 'TPE', 'secure')).toBe('plan');
    expect(moduleAccess(true, 'TPE', 'manage')).toBe('ok');
  });
});
