// Échéances de caisse (demande d'Olivier du 21 déc. 2026, COP-04) : ce qui doit sortir ou entrer à une date connue.
// Browser-safe and deterministic. Only reads what the business already recorded: supplier purchases with a payment
// date and issued invoices not yet paid (same term rule as receivables()). The carnet's own credit sales carry no
// date only when the owner wrote one (carnetDueItems); the others stay « sans date ».
import type { RecordItem } from './types';
import { receivables } from './insights';
import type { CarnetState } from './carnet';

export type CashDue = { id: string; dir: 'OUT' | 'IN'; label: string; date: string; amount: number };
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function cashDueItems(records: readonly RecordItem[], today: string): CashDue[] {
  const now = new Date(`${today}T12:00:00Z`);
  const out: CashDue[] = [];
  for (const r of records) {
    if (r.kind !== 'registry' || r.status === 'ARCHIVED' || r.data['entryType'] !== 'PURCHASE' || r.data['purchaseStage'] === 'PAID') continue;
    const date = String(r.data['purchaseDue'] ?? ''), amount = Number(r.data['purchaseAmount']);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount <= 0) continue;
    out.push({ id: r.id, dir: 'OUT', label: String(r.data['supplier'] || r.data['name'] || r.title), date, amount: Math.round(amount) });
  }
  for (const i of receivables([...records], now).items)
    out.push({ id: i.id, dir: 'IN', label: i.client || i.title, date: iso(now.getTime() - i.daysLate * DAY), amount: Math.round(i.amount) });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Credit sales of the carnet with a promised day: what is still owed on each, on that day. */
export function carnetDueItems(state: Pick<CarnetState, 'receivables'>): CashDue[] {
  return state.receivables.flatMap(r => r.sales.filter(s => s.dueDate && s.due > 0)
    .map(s => ({ id: s.saleId, dir: 'IN' as const, label: s.customer, date: s.dueDate as string, amount: s.due })));
}

/** Everything already late plus what falls within `days` from today (inclusive). */
export function dueWithin(items: readonly CashDue[], today: string, days: number) {
  const limit = iso(Date.parse(`${today}T12:00:00Z`) + days * DAY);
  const list = items.filter(i => i.date <= limit).map(i => ({ ...i, late: i.date < today })).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const sum = (d: CashDue['dir']) => list.filter(i => i.dir === d).reduce((s, i) => s + i.amount, 0);
  return { list, out: sum('OUT'), in: sum('IN') };
}
