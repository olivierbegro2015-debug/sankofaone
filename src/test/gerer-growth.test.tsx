import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { maturityDiagnostic, workingCapital, economicResults } from '@/one/dataAnalytics';
import { BusinessAnalysisCard } from '@/one/BusinessAnalysisCard';
import type { LedgerEntry, RecordItem, Workspace } from '@/one/types';

const m = (n: number, income: number, expenses: number) => Array.from({ length: n }, (_, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, income, expenses, margin: income - expenses }));
const entry = (lines: { account: string; debit: number; credit: number }[]): LedgerEntry => ({ id: 'e', businessId: 'b', label: 'x', date: '2026-11-01', lines, documentId: 'd', status: 'APPROVED', createdAt: '2026-11-01' } as unknown as LedgerEntry);

describe('point 66 : maturité', () => {
  it('niveaux successifs et conseils du niveau suivant', () => {
    expect(maturityDiagnostic({ formed: false, invoices: 10, postedEntries: 5, months: m(12, 100, 50), documents: 9, stockItems: 1 }).level).toBe(1);
    const d = maturityDiagnostic({ formed: true, invoices: 3, postedEntries: 1, months: m(5, 100, 50), documents: 0, stockItems: 0 });
    expect(d.level).toBe(3);
    expect(d.next).toEqual(['Au moins 6 mois d’activité enregistrés', 'Stock ou pièces justificatives classés']);
    expect(maturityDiagnostic({ formed: true, invoices: 3, postedEntries: 1, months: m(12, 100, 50), documents: 5, stockItems: 0 }).level).toBe(5);
  });
});
describe('point 72 : besoin en fonds de roulement', () => {
  it('créances + stock − dettes fournisseurs, en jours de ventes', () => {
    const r = workingCapital({ receivables: 300_000, stockValue: 200_000, journal: [entry([{ account: '601', debit: 200_000, credit: 0 }, { account: '401', debit: 0, credit: 200_000 }])], months: m(3, 900_000, 0) });
    expect(r).toMatchObject({ supplierDebt: 200_000, need: 300_000, days: 10 });
  });
});
describe('point 85 : résultats économiques', () => {
  it('compare les 3 premiers et les 3 derniers mois', () => {
    const months = [...m(3, 100_000, 80_000), ...m(3, 200_000, 120_000)];
    expect(economicResults(months, [])).toMatchObject({ enough: true, firstIncome: 100_000, lastIncome: 200_000, incomeChange: 100, marginGain: 60_000 });
    expect(economicResults(m(3, 1, 0), []).enough).toBe(false);
  });
});

describe('écran Analyse de mon activité (données fictives)', () => {
  it('affiche maturité, fonds de roulement, progrès, rapport et remboursement', () => {
    const inv = (id: string, d: string): RecordItem => ({ id, kind: 'invoices', status: 'APPROVED', title: id, revision: 0, createdAt: d, updatedAt: d, data: { client: 'Awa', description: 'Savon', quantity: 2, unitPrice: 5000 } } as unknown as RecordItem);
    const ws = { business: { id: 'b', name: 'Test', country: 'CI' }, records: [inv('a', new Date().toISOString())], documents: [], audit: [], connectors: [], journal: [] } as unknown as Workspace;
    render(<BusinessAnalysisCard workspace={ws} />);
    for (const id of ['maturity', 'working-capital', 'economic-results', 'monthly-report', 'repayment-capacity', 'product-margins']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(within(screen.getByTestId('maturity')).getByText(/Niveau 1\/5/)).toBeTruthy();
    expect(within(screen.getByTestId('economic-results')).getByText(/au moins 4 mois/)).toBeTruthy();
  });
});
