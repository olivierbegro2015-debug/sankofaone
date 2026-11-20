import { describe, expect, it } from 'vitest';
import { actionPlan, financeChecklist, readinessLevel } from '@/one/trajectoire';
import type { DocumentItem, LedgerEntry, RecordItem } from '@/one/types';

const now = new Date('2026-11-15T10:00:00Z');
const rec = (kind: RecordItem['kind'], status: string, createdAt: string, data: RecordItem['data'] = {}): RecordItem => ({ id: `${kind}-${createdAt}-${status}`, businessId: 'b', kind, title: kind, status, createdAt, updatedAt: createdAt, data });
const doc = (category: string): DocumentItem => ({ id: category, businessId: 'b', name: category, category, mimeType: 'application/pdf', size: 1, checksum: 'x', version: 1, createdAt: '2026-10-01' });
const entry = (date: string): LedgerEntry => ({ id: date, businessId: 'b', label: 'x', date, lines: [], documentId: '', status: 'APPROVED', createdAt: date });

const full = {
  records: [rec('formalizations', 'OFFICIAL_PROOF_RECORDED', '2026-06-01'),
    ...['2026-07-05', '2026-09-05', '2026-11-02'].map(d => rec('invoices', 'PAID', d, { amount: 100000, paid: true }))],
  documents: ['Juridique', 'Identité', 'Fiscal', 'Comptabilité'].map(doc),
  journal: ['2026-08-10', '2026-09-10', '2026-10-10'].map(entry),
  guaranteeDeclared: true,
};

describe('Trajectoire — préparation au financement', () => {
  it('covers the six areas of the checklist', () => {
    expect(new Set(financeChecklist(full, now).map(c => c.area))).toEqual(new Set(['legal', 'accounting', 'flows', 'evidence', 'tax', 'guarantees']));
  });
  it('a complete, registered business is "présentable" with an empty plan', () => {
    const items = financeChecklist(full, now);
    expect(readinessLevel(items)).toEqual({ level: 'PRESENTABLE', met: 10, total: 10 });
    expect(actionPlan(items)).toEqual([]);
  });
  it('never "présentable" without the official registration, even with everything else', () => {
    const items = financeChecklist({ ...full, records: full.records.filter(r => r.kind !== 'formalizations') }, now);
    expect(readinessLevel(items).level).toBe('BUILDING');
  });
  it('accounting needs one entry in each of the last 3 full months', () => {
    const gap = financeChecklist({ ...full, journal: [entry('2026-08-10'), entry('2026-10-10')] }, now);
    expect(gap.find(c => c.id === 'acc-3months')!.met).toBe(false);
  });
  it('overdue unpaid invoices above 30 % fail the criterion', () => {
    const records = [...full.records, rec('invoices', 'APPROVED', '2026-08-01', { amount: 500000 })];
    expect(financeChecklist({ ...full, records }, now).find(c => c.id === 'flows-unpaid')!.met).toBe(false);
  });
  it('the guarantee is only what the owner declares', () => {
    const items = financeChecklist({ ...full, guaranteeDeclared: false }, now);
    const g = items.find(c => c.id === 'guarantee')!;
    expect(g.met).toBe(false); expect(g.declared).toBe(true);
  });
  it('an empty space starts at "À démarrer" and every gap lands in 30, 60 or 90 days', () => {
    const items = financeChecklist({ records: [], documents: [], journal: [] }, now);
    expect(readinessLevel(items).level).toBe('START');
    const plan = actionPlan(items);
    expect(plan.map(p => p.days)).toEqual([30, 60, 90]);
    expect(plan.flatMap(p => p.actions).length).toBe(items.filter(i => !i.met).length);
  });
});
