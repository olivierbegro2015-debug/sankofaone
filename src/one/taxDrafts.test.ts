import { describe, expect, it } from 'vitest';
import { recentMonths, vatDraft } from './taxDrafts';

const inv = (status: string, createdAt: string, quantity: number, unitPrice: number) => ({ id: createdAt + status, businessId: 'b', kind: 'invoices', title: 'F', status, data: { quantity, unitPrice }, createdAt, updatedAt: createdAt, revision: 0 }) as any;
const entry = (date: string, account: string, debit: number) => ({ id: date, businessId: 'b', label: 'Achat', date, lines: [{ account, debit, credit: 0 }], documentId: 'd', status: 'DRAFT', createdAt: date }) as any;

describe('brouillon de TVA', () => {
  it('Côte d’Ivoire : 18 % des factures validées du mois, moins la TVA récupérable', () => {
    const d = vatDraft([inv('APPROVED', '2026-10-03T10:00:00Z', 2, 50000), inv('DRAFT', '2026-10-05T10:00:00Z', 1, 999999), inv('APPROVED', '2026-09-30T10:00:00Z', 1, 10000)], [entry('2026-10-10', '4452', 5400)], 'CI', '2026-10');
    expect(d.base).toBe(100000);
    expect(d.collected).toBe(18000);
    expect(d.deductible).toBe(5400);
    expect(d.net).toBe(12600);
    expect(d.invoices).toBe(1);
  });
  it('aucun taux présumé pour un pays sans règle validée', () => {
    const d = vatDraft([inv('APPROVED', '2026-10-03T10:00:00Z', 1, 1000)], [], 'GH', '2026-10');
    expect(d.rate).toBeNull();
    expect(d.collected).toBeNull();
    expect(d.base).toBe(1000);
  });
  it('propose les mois clos précédents', () => {
    expect(recentMonths(new Date('2026-11-05T00:00:00Z'), 2)).toEqual(['2026-10', '2026-09']);
  });
});
