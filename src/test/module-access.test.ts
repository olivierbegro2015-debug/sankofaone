import { describe, it, expect } from 'vitest';
import { KIND_MODULE, activePlan, canBookExpert, companyFormed, moduleAccess } from '../one/payments';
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
  it('Gérer, Sécuriser et Développer restent fermés sans abonnement, même entreprise créée', () => {
    for (const m of ['manage', 'secure', 'grow'] as const) expect(moduleAccess(true, null, m)).toBe('plan');
  });
  it('un abonnement de plus de 30 jours ou non payé n’ouvre plus rien', () => {
    const now = Date.parse('2026-11-15T00:00:00Z');
    expect(activePlan([{ product: 'PME', status: 'PAID', created_at: '2026-10-10T00:00:00Z' }], now)).toBeNull();
    expect(activePlan([{ product: 'PME', status: 'PENDING', created_at: '2026-11-14T00:00:00Z' }], now)).toBeNull();
    expect(activePlan([{ product: 'TPE', status: 'PAID', created_at: '2026-11-01T00:00:00Z' }], now)).toBe('TPE');
  });
  it('le rendez-vous avec un expert est réservé aux abonnés TPE ou PME', () => {
    expect(canBookExpert(null)).toBe(false);
    expect(canBookExpert('TPE')).toBe(true);
    expect(canBookExpert('PME')).toBe(true);
  });
  it('le Carnet est réservé aux abonnés Gérer (TPE ou PME)', () => {
    const carnet = KIND_MODULE['carnet'];
    expect(carnet).toBe('manage');
    expect(moduleAccess(true, null, carnet!)).toBe('plan');
    expect(moduleAccess(true, 'TPE', carnet!)).toBe('ok');
    expect(moduleAccess(true, 'PME', carnet!)).toBe('ok');
  });
});
