import { describe, it, expect } from 'vitest';
import { applyStockMoves, leaveBalance, loanFollowup, missingContributionMonths, payslip, quizScore, roundLocation, followupsDue, purchaseStatus, PNRI_QUIZ } from '@/one/managementTools';
import { cnpsCi, itsCi } from '@/one/gestionTools';

describe('registres de gestion', () => {
  it('F20 : une sortie supérieure au stock est refusée', () => {
    const r = applyStockMoves([{ item: 'Pagne', kind: 'IN', qty: 10, date: '2026-01-01' }, { item: 'Pagne', kind: 'OUT', qty: 12, date: '2026-01-02' }, { item: 'Pagne', kind: 'OUT', qty: 4, date: '2026-01-03' }]);
    expect(r.stock['Pagne']).toBe(6); expect(r.refused).toHaveLength(1);
  });
  it('STO-02 : une unité défectueuse retournée augmente le stock en magasin, pas le disponible', () => {
    const r = applyStockMoves([
      { item: 'Radio', kind: 'IN', qty: 10, date: '2026-01-01' }, { item: 'Radio', kind: 'OUT', qty: 3, date: '2026-01-02' },
      { item: 'Radio', kind: 'RETURN_DEFECT', qty: 1, date: '2026-01-03' }, { item: 'Radio', kind: 'DISCARD', qty: 2, date: '2026-01-04' },
    ]);
    expect(r.stock['Radio']).toBe(7);
    expect(r.defective['Radio']).toBe(1);
    expect(r.refused).toHaveLength(1);
  });
  it('F20 : l’inventaire signale un écart', () => {
    const r = applyStockMoves([{ item: 'Sac', kind: 'IN', qty: 5, date: '2026-01-01' }, { item: 'Sac', kind: 'COUNT', qty: 3, date: '2026-01-05' }]);
    expect(r.gaps[0]).toEqual({ item: 'Sac', expected: 5, counted: 3 }); expect(r.stock['Sac']).toBe(3);
  });
  it('F24 : commande non payée après la date = en retard', () => {
    const now = Date.parse('2026-03-10');
    const s = purchaseStatus([{ supplier: 'A', amount: 1000, dueDate: '2026-03-01', stage: 'RECEIVED' }, { supplier: 'B', amount: 1000, dueDate: '2026-03-01', stage: 'PAID' }], now);
    expect(s.map(x => x.overdue)).toEqual([true, false]);
  });
  it('F25 : 2,2 jours de congé par mois', () => { expect(leaveBalance(12, 10)).toEqual({ earned: 26.4, taken: 10, left: 16.4 }); });
  it('F29 : relances du jour ou en retard', () => {
    const r = followupsDue([{ name: 'X', next: '2026-03-01', done: false }, { name: 'Y', next: '2026-04-01', done: false }, { name: 'Z', next: '2026-02-01', done: true }], Date.parse('2026-03-03'));
    expect(r.map(x => x.name)).toEqual(['X']); expect(r[0]!.late).toBe(2);
  });
  it('F26 : net = brut − CNPS − ITS − CMU + indemnités', () => {
    const r = payslip({ employee: 'A', month: '2026-01', base: 200_000, bonuses: 50_000, allowances: 20_000, parts: 1 });
    expect(r.gross).toBe(250_000);
    expect(r.net).toBe(250_000 - cnpsCi(250_000).employee - itsCi(250_000, 1).net - 500 + 20_000);
  });
});

describe('suivi PNRI', () => {
  it('008 : position refusée sans raison, arrondie sinon', () => {
    expect(roundLocation(5.3456789, -4.0123456, '')).toBeNull();
    expect(roundLocation(5.3456789, -4.0123456, 'clients')).toEqual({ lat: 5.346, lng: -4.012, reason: 'clients' });
  });
  it('056/061 : mois sans justificatif', () => {
    expect(missingContributionMonths('2026-01', ['2026-01', '2026-03'], new Date(Date.UTC(2026, 4, 15)))).toEqual(['2026-02', '2026-04']);
  });
  it('088 : échéances en retard', () => {
    const r = loanFollowup('2026-01-05', 10_000, 12, 2, Date.parse('2026-04-10'));
    expect(r.due).toBe(4); expect(r.late).toBe(2); expect(r.lateAmount).toBe(20_000);
  });
  it('088 : un nombre de mensualités démesuré est plafonné, sans bloquer la page', () => {
    const t0 = Date.now();
    const r = loanFollowup('2026-01-05', 10_000, 1e12, 0, Date.parse('2026-04-10'));
    expect(Date.now() - t0).toBeLessThan(500);
    expect(r.due).toBe(4); expect(r.left).toBe(600);
  });
  it('091/092 : attestation à partir de 4 bonnes réponses sur 5', () => {
    const good = PNRI_QUIZ.map(q => q.answer);
    expect(quizScore(good).passed).toBe(true);
    expect(quizScore([...good.slice(0, 4), (good[4]! + 1) % 3]).passed).toBe(true);
    expect(quizScore([...good.slice(0, 3), (good[3]! + 1) % 3, (good[4]! + 1) % 3]).passed).toBe(false);
  });
});

describe('taxes employeur CI sur le bulletin', () => {
  it('local 1,2 % + FDFP 0,4 % + 1,2 % sur 250 000 bruts', async () => {
    const { payslip } = await import('@/one/managementTools');
    const r = payslip({ employee: 'A', month: '2026-11', base: 200_000, bonuses: 50_000, allowances: 0, parts: 1 });
    expect([r.employerTax, r.apprenticeship, r.training]).toEqual([3_000, 1_000, 3_000]);
    expect(payslip({ employee: 'A', month: '2026-11', base: 250_000, bonuses: 0, allowances: 0, parts: 1, expat: true }).employerTax).toBe(26_000);
  });
});
