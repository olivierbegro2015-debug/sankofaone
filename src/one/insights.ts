// Browser-safe, deterministic dashboard insights (maquettes tableau de bord, Fiscalis 360, My Business).
// The readiness score is an internal indicator, never an official compliance certification.
import type { DocumentItem, RecordItem } from './types';

export const INSIGHTS_VERSION = 'SANKOFA-INSIGHTS-2026-1';
const OPEN = (s: string) => !['CLOSED', 'WON', 'LOST', 'REVOKED'].includes(s);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export interface Deadline { id: string; title: string; dueDate: string; status: string; overdue: boolean; daysLeft: number }

export function deadlines(records: RecordItem[], now = new Date()): Deadline[] {
  const today = dayKey(now);
  return records
    .filter(r => r.kind === 'obligations' && OPEN(r.status) && typeof r.data['dueDate'] === 'string' && /^\d{4}-\d{2}-\d{2}/.test(String(r.data['dueDate'])))
    .map(r => {
      const due = String(r.data['dueDate']).slice(0, 10);
      const daysLeft = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
      return { id: r.id, title: r.title, dueDate: due, status: r.status, overdue: daysLeft < 0, daysLeft };
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export interface ScorePart { label: string; points: number; max: number; done: boolean }

/** Readiness score out of 100: identity, formalization progress, legal documents, deadlines kept. */
export function readinessScore(records: RecordItem[], documents: DocumentItem[], now = new Date()): { score: number; parts: ScorePart[] } {
  const identity = documents.some(d => d.category === 'Identité');
  const legal = documents.some(d => d.category === 'Juridique');
  const forms = records.filter(r => r.kind === 'formalizations');
  const formPoints = forms.some(r => r.status === 'OFFICIAL_PROOF_RECORDED') ? 25
    : forms.some(r => ['APPROVED', 'DEPOSIT_REPORTED', 'PREPARED'].includes(r.status)) ? 15
    : forms.length ? 5 : 0;
  const dl = deadlines(records, now);
  const overdue = dl.filter(d => d.overdue).length;
  const deadlinePoints = overdue === 0 ? 25 : Math.max(0, 25 - overdue * 10);
  const parts: ScorePart[] = [
    { label: 'Pièce d’identité au coffre', points: identity ? 25 : 0, max: 25, done: identity },
    { label: 'Formalisation avancée', points: formPoints, max: 25, done: formPoints === 25 },
    { label: 'Documents juridiques générés', points: legal ? 25 : 0, max: 25, done: legal },
    { label: 'Aucune échéance dépassée', points: deadlinePoints, max: 25, done: overdue === 0 },
  ];
  return { score: parts.reduce((s, p) => s + p.points, 0), parts };
}

export const invoiceAmount = (r: RecordItem) => Number(r.data['quantity'] || 0) * Number(r.data['unitPrice'] || 0) || Number(r.data['amount'] || 0);

/** Last 12 months of invoiced amounts (by creation month), oldest first. */
export function monthlyRevenue(records: RecordItem[], now = new Date()): { month: string; total: number }[] {
  const out: { month: string; total: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ month: d.toISOString().slice(0, 7), total: 0 });
  }
  for (const r of records) {
    if (r.kind !== 'invoices') continue;
    const slot = out.find(m => m.month === r.createdAt.slice(0, 7));
    if (slot) slot.total += invoiceAmount(r);
  }
  return out;
}

/** Month grid (Monday first) with obligation days marked. */
export function monthGrid(year: number, month: number, dl: Deadline[]): { date: string; inMonth: boolean; due: Deadline[] }[] {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const cells: { date: string; inMonth: boolean; due: Deadline[] }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(year, month, 1 - offset + i));
    const key = dayKey(d);
    cells.push({ date: key, inMonth: d.getUTCMonth() === month, due: dl.filter(x => x.dueDate === key) });
  }
  return cells;
}
