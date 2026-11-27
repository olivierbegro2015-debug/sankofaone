import { describe, expect, it } from 'vitest';
import { deadlines, monthGrid, monthlyRevenue, readinessScore, receivables } from './insights';
import type { DocumentItem, RecordItem } from './types';

const now = new Date('2026-11-04T12:00:00Z');
const rec = (p: Partial<RecordItem>): RecordItem => ({ id: Math.random().toString(), businessId: 'b', kind: 'obligations', title: 't', status: 'OPEN', createdAt: '2026-11-01T00:00:00Z', updatedAt: '', data: {}, ...p });
const doc = (category: string): DocumentItem => ({ id: category, businessId: 'b', name: 'n', category, mimeType: 'application/pdf', size: 1, checksum: 'x', version: 1, createdAt: '' });

describe('insights', () => {
  it('sorts open deadlines and flags overdue ones', () => {
    const d = deadlines([rec({ data: { dueDate: '2026-11-15' } }), rec({ data: { dueDate: '2026-11-01' } }), rec({ status: 'CLOSED', data: { dueDate: '2026-11-02' } })], now);
    expect(d.map(x => x.dueDate)).toEqual(['2026-11-01', '2026-11-15']);
    expect(d[0]?.overdue).toBe(true);
    expect(d[1]?.daysLeft).toBe(11);
  });
  it('gives 100 only with identity, official proof, legal documents and no overdue deadline', () => {
    expect(readinessScore([rec({ kind: 'formalizations', status: 'OFFICIAL_PROOF_RECORDED' })], [doc('Identité'), doc('Juridique')], now).score).toBe(100);
    expect(readinessScore([], [], now).score).toBe(25);
    expect(readinessScore([rec({ data: { dueDate: '2026-10-01' } })], [], now).score).toBe(15);
  });
  it('sums invoices per month over 12 months', () => {
    const m = monthlyRevenue([rec({ kind: 'invoices', status: 'APPROVED', data: { quantity: 2, unitPrice: 50000 } })], now);
    expect(m).toHaveLength(12);
    expect(m[11]).toEqual({ month: '2026-11', total: 100000 });
  });
  it('builds a Monday-first month grid', () => {
    const g = monthGrid(2026, 10, []);
    expect(g[0]?.date).toBe('2026-10-26');
    expect(g.find(c => c.date === '2026-11-15')?.inMonth).toBe(true);
  });
  it('un avoir de 200 réduit à 800 les ventes et la créance d’une facture de 1 000', () => {
    const rows = [rec({ id: 'invoice', kind: 'invoices', status: 'APPROVED', data: { amount: 1000 } }), rec({ id: 'credit', kind: 'invoices', status: 'APPROVED', data: { amount: 200, creditFor: 'invoice' } })];
    expect(monthlyRevenue(rows, now)[11]?.total).toBe(800);
    expect(receivables(rows, now).total).toBe(800);
    expect(receivables(rows, now).items.map(r => r.id)).toEqual(['invoice']);
  });
  it('un avoir brouillon ne réduit pas les ventes ni la créance', () => {
    const rows = [rec({ id: 'invoice', kind: 'invoices', status: 'APPROVED', data: { amount: 1000 } }), rec({ kind: 'invoices', status: 'DRAFT', data: { amount: 200, creditFor: 'invoice' } })];
    expect(monthlyRevenue(rows, now)[11]?.total).toBe(1000);
    expect(receivables(rows, now).total).toBe(1000);
  });
  it('une facture entièrement annulée par avoir n’est plus relancée', () => {
    expect(receivables([rec({ id: 'invoice', kind: 'invoices', status: 'APPROVED', data: { amount: 1000 } }), rec({ kind: 'invoices', status: 'APPROVED', data: { amount: 1000, creditFor: 'invoice' } })], now).items).toEqual([]);
  });
});
