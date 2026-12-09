import { describe, it, expect } from 'vitest';
import { monthlyReport, productMargins } from '@/one/dataAnalytics';
import type { RecordItem } from '@/one/types';

const now = new Date('2026-12-09T12:00:00Z');
const inv = (id: string, description: string, quantity: number, unitPrice: number) => ({ id, kind: 'invoices', status: 'APPROVED', title: id, revision: 0, createdAt: '2026-11-10T00:00:00Z', data: { description, quantity, unitPrice, client: 'A' } }) as unknown as RecordItem;
const stock = { id: 's', kind: 'registry', status: 'APPROVED', title: 'Savon', revision: 0, createdAt: '2026-10-01T00:00:00Z', data: { entryType: 'STOCK', name: 'Savon', unitCost: 300, stockQty: 2, minQty: 5 } } as unknown as RecordItem;

describe('module Gérer : rentabilité et rapport du mois', () => {
  it('marge par produit calculée avec le coût du stock, inconnue sinon', () => {
    const p = productMargins([inv('a', 'Savon', 10, 500), inv('b', 'Livraison', 1, 2000), stock], now);
    expect(p.find(x => x.label === 'Savon')).toMatchObject({ sales: 5000, cost: 3000, margin: 2000, marginPct: 40 });
    expect(p.find(x => x.label === 'Livraison')).toMatchObject({ sales: 2000, cost: null, margin: null });
  });
  it('le rapport signale perte, impayés, échéances et stock bas', () => {
    const r = monthlyReport({ months: [{ month: '2026-11', income: 1000, expenses: 1500, margin: -500 }, { month: '2026-12', income: 0, expenses: 0, margin: 0 }],
      receivables: { items: [{ overdue: true }], overdueTotal: 700 }, deadlines: [{ dueDate: '2026-12-20' }, { dueDate: '2027-03-01' }], lowStock: ['Savon'] }, now);
    expect(r).toMatchObject({ month: '2026-11', margin: -500, overdueCount: 1, dueSoon: 1 });
    expect(r.points).toHaveLength(4);
  });
  it('rien d’urgent', () => {
    expect(monthlyReport({ months: [{ month: '2026-11', income: 10, expenses: 0, margin: 10 }], receivables: { items: [], overdueTotal: 0 }, deadlines: [], lowStock: [] }, now).points).toEqual(['Rien d’urgent ce mois-ci.']);
  });
});

import { repaymentCapacity } from '@/one/dataAnalytics';
describe('Développer : capacité de remboursement', () => {
  it('un tiers de la marge mensuelle moyenne des 6 derniers mois', () => {
    const months = Array.from({ length: 6 }, () => ({ margin: 300_000 }));
    expect(repaymentCapacity(months).maxInstalment).toBe(100_000);
    const r = repaymentCapacity(months, { amount: 1_200_000, annualRatePct: 0, termMonths: 12 });
    expect(r).toMatchObject({ instalment: 100_000, affordable: true });
    expect(repaymentCapacity(months, { amount: 1_200_000, annualRatePct: 12, termMonths: 12 }).affordable).toBe(false);
  });
  it('marge négative : aucune capacité', () => { expect(repaymentCapacity([{ margin: -5 }]).maxInstalment).toBe(0); });
});
