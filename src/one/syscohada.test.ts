import { describe, expect, it } from 'vitest';
import { quickLines, statements } from './syscohada';
import type { LedgerEntry } from './types';

const entry = (lines: ReturnType<typeof quickLines>, date = '2026-11-01'): LedgerEntry => ({ id: date + Math.random(), businessId: 'b', label: 'x', date, lines, documentId: 'd', status: 'APPROVED', createdAt: date });

describe('SYSCOHADA simplifié', () => {
  it('une vente de 118 000 FCFA TTC en espèces donne 100 000 HT et 18 000 de TVA', () => {
    expect(quickLines('SALE_GOODS', 118_000, '571', true, 'Vente', 'CI')).toEqual([
      { account: '571', label: 'Vente', debit: 118_000, credit: 0 },
      { account: '701', label: 'Vente', debit: 0, credit: 100_000 },
      { account: '4431', label: 'Vente', debit: 0, credit: 18_000 },
    ]);
  });
  it('chaque saisie simple est équilibrée', () => {
    const lines = quickLines('SUPPLIES', 35_500, '585', true, 'Électricité', 'CI');
    expect(lines.reduce((t, l) => t + l.debit, 0)).toBe(lines.reduce((t, l) => t + l.credit, 0));
  });
  it('le loyer n’a pas de TVA déductible', () => {
    expect(quickLines('RENT', 150_000, '521', true, 'Loyer', 'CI').map(l => l.account)).toEqual(['622', '521']);
  });
  it('résultat et TVA à payer', () => {
    const s = statements([entry(quickLines('SALE_SERVICE', 118_000, '571', true, 'a', 'CI')), entry(quickLines('PURCHASE_GOODS', 59_000, '571', true, 'b', 'CI'))]);
    expect(s.income).toBe(100_000); expect(s.expenses).toBe(50_000); expect(s.result).toBe(50_000);
    expect(s.vatDue).toBe(9_000); expect(s.treasury).toBe(59_000);
  });
});

describe('V6.2 : TVA et soldes cumulés', () => {
  it('hors Côte d’Ivoire, aucune TVA n’est calculée automatiquement', () => {
    expect(quickLines('SALE_GOODS', 118_000, '571', true, 'Vente', 'SN')).toEqual([
      { account: '571', label: 'Vente', debit: 118_000, credit: 0 },
      { account: '701', label: 'Vente', debit: 0, credit: 118_000 },
    ]);
  });
  it('la trésorerie et le capital incluent les opérations d’avant la période', () => {
    const s = statements([entry(quickLines('CAPITAL', 500_000, '521', false, 'Apport', 'CI'), '2026-01-10'), entry(quickLines('SALE_SERVICE', 100_000, '571', false, 'Vente', 'CI'), '2026-11-05')], '2026-11-01', '2026-11-30');
    expect(s.treasury).toBe(600_000);
    expect(s.capital).toBe(500_000);
    expect(s.income).toBe(100_000);
  });
});
