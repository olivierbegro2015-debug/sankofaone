// Analyse de données (browser-safe, deterministic): month series, shares and simple forecasts.
// Forecasts are indicative moving averages, never a promise or a financial statement.
import type { LedgerEntry, RecordItem } from './types';
import { invoiceAmount, issuedInvoice, postedEntry } from './insights';

export const monthsBack = (n: number, now = new Date()) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1)).toISOString().slice(0, 7));

/** Counts (or sums `value`) per month over the last `n` months; rows outside the window are ignored. */
export function monthSeries<T>(rows: readonly T[], date: (r: T) => string | null | undefined, n = 12, now = new Date(), value: (r: T) => number = () => 1) {
  const months = monthsBack(n, now); const idx = new Map(months.map((m, i) => [m, i])); const v = months.map(() => 0);
  for (const r of rows) { const i = idx.get(String(date(r) ?? '').slice(0, 7)); if (i !== undefined) v[i]! += value(r); }
  return months.map((month, i) => ({ month, value: v[i]! }));
}
export function shareBy<T>(rows: readonly T[], key: (r: T) => string, value: (r: T) => number = () => 1) {
  const m = new Map<string, number>(); for (const r of rows) { const k = key(r) || '—'; m.set(k, (m.get(k) ?? 0) + value(r)); }
  const total = [...m.values()].reduce((s, x) => s + x, 0);
  return [...m].map(([key, n]) => ({ key, value: n, pct: total ? Math.round((n / total) * 1000) / 10 : 0 })).sort((a, b) => b.value - a.value);
}
/** Change of the last month against the previous one, in %, or null when the previous month is 0. */
export function growth(series: { value: number }[]): number | null {
  const a = series.at(-2)?.value ?? 0, b = series.at(-1)?.value ?? 0;
  return a ? Math.round(((b - a) / a) * 1000) / 10 : null;
}
/** Next-month estimate: average of the last 3 months. */
export const forecastNext = (series: { value: number }[]) => { const l = series.slice(-3); return l.length ? Math.round(l.reduce((s, x) => s + x.value, 0) / l.length) : 0; };

/** Entrepreneur analysis over posted SYSCOHADA entries (class 7 income, class 6 expenses), invoices as fallback for income. */
export function businessAnalysis(journal: readonly LedgerEntry[], records: readonly RecordItem[], now = new Date()) {
  const posted = journal.filter(postedEntry);
  const sumClass = (e: LedgerEntry, c: string, side: 'credit' | 'debit') => e.lines.filter(l => l.account.startsWith(c)).reduce((s, l) => s + (side === 'credit' ? l.credit - l.debit : l.debit - l.credit), 0);
  const ledgerIncome = monthSeries(posted, e => e.date, 12, now, e => sumClass(e, '7', 'credit'));
  const invoices = records.filter(issuedInvoice);
  const invoiceIncome = monthSeries(invoices, r => r.createdAt, 12, now, invoiceAmount);
  const useLedger = ledgerIncome.some(m => m.value !== 0);
  const income = useLedger ? ledgerIncome : invoiceIncome;
  const expenses = monthSeries(posted, e => e.date, 12, now, e => sumClass(e, '6', 'debit'));
  const months = income.map((m, i) => { const exp = expenses[i]!.value; const margin = m.value - exp; return { month: m.month, income: m.value, expenses: exp, margin, marginPct: m.value ? Math.round((margin / m.value) * 1000) / 10 : null }; });
  const totalIncome = months.reduce((s, m) => s + m.income, 0), totalExpenses = months.reduce((s, m) => s + m.expenses, 0);
  const clients = shareBy(invoices, r => String(r.data['client'] ?? '').trim(), invoiceAmount).slice(0, 5);
  return {
    source: useLedger ? 'LEDGER' as const : 'INVOICES' as const, months, totalIncome, totalExpenses, margin: totalIncome - totalExpenses,
    marginPct: totalIncome ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 1000) / 10 : null,
    incomeGrowth: growth(income), forecastIncome: forecastNext(income), forecastExpenses: forecastNext(expenses),
    averageInvoice: invoices.length ? Math.round(invoices.reduce((s, r) => s + invoiceAmount(r), 0) / invoices.length) : 0,
    topClients: clients, topClientShare: clients[0]?.pct ?? 0,
  };
}

export const toCsv = (rows: (string | number | null)[][]) => rows.map(r => r.map(c => { const s = c === null ? '' : String(c); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');

const nameKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export type ProductMargin = { label: string; sales: number; quantity: number; cost: number | null; margin: number | null; marginPct: number | null };
/**
 * Point 37 — profitability per product or service, over issued invoices (12 months). The cost is known only when an
 * invoice line matches a stock item by name (unit cost × quantity); otherwise it stays unknown, never guessed.
 */
export function productMargins(records: readonly RecordItem[], now = new Date()): ProductMargin[] {
  const since = new Date(now); since.setUTCMonth(since.getUTCMonth() - 12);
  const stock = new Map<string, number>();
  for (const r of records) if (r.kind === 'registry' && r.data['entryType'] === 'STOCK' && Number(r.data['unitCost']) > 0) stock.set(nameKey(String(r.data['name'] ?? r.title)), Number(r.data['unitCost']));
  const rows = new Map<string, ProductMargin>();
  for (const r of records) {
    if (!issuedInvoice(r) || new Date(r.createdAt) < since) continue;
    const label = String(r.data['description'] ?? '').trim().split('\n')[0]!.slice(0, 80) || 'Sans description';
    const key = nameKey(label);
    const qty = Number(r.data['quantity'] || 0) || 1;
    const row = rows.get(key) ?? { label, sales: 0, quantity: 0, cost: stock.has(key) ? 0 : null, margin: null, marginPct: null };
    row.sales += invoiceAmount(r); row.quantity += qty;
    if (row.cost !== null) row.cost += qty * stock.get(key)!;
    rows.set(key, row);
  }
  return [...rows.values()].map(p => p.cost === null ? p : { ...p, margin: p.sales - p.cost, marginPct: p.sales ? Math.round(((p.sales - p.cost) / p.sales) * 1000) / 10 : null })
    .sort((a, b) => b.sales - a.sales).slice(0, 10);
}

export type MonthlyReport = { month: string; income: number; expenses: number; margin: number; overdueTotal: number; overdueCount: number; dueSoon: number; lowStock: string[]; points: string[] };
/**
 * Point 45 — monthly management and compliance report from the workspace data (last full month). Indicative:
 * never a financial statement nor a compliance certificate.
 */
export function monthlyReport(input: { months: { month: string; income: number; expenses: number; margin: number }[]; receivables: { items: { overdue?: boolean; daysLate?: number; amount?: number }[]; overdueTotal: number }; deadlines: { dueDate: string }[]; lowStock: string[] }, now = new Date()): MonthlyReport {
  const last = input.months[input.months.length - 2] ?? input.months[input.months.length - 1] ?? { month: '', income: 0, expenses: 0, margin: 0 };
  const overdueCount = input.receivables.items.filter(i => i.overdue || (i.daysLate ?? 0) > 0).length;
  const in30 = now.getTime() + 30 * 864e5;
  const dueSoon = input.deadlines.filter(d => { const t = Date.parse(d.dueDate); return t >= now.getTime() - 864e5 && t <= in30; }).length;
  const points: string[] = [];
  if (last.margin < 0) points.push('Tes dépenses ont dépassé tes recettes : regarde tes plus grosses dépenses.');
  if (overdueCount) points.push(`${overdueCount} facture(s) en retard de paiement : envoie une relance.`);
  if (dueSoon) points.push(`${dueSoon} échéance(s) dans les 30 prochains jours.`);
  if (input.lowStock.length) points.push(`Stock bas : ${input.lowStock.slice(0, 5).join(', ')}.`);
  if (!points.length) points.push('Rien d’urgent ce mois-ci.');
  return { month: last.month, income: last.income, expenses: last.expenses, margin: last.margin, overdueTotal: input.receivables.overdueTotal, overdueCount, dueSoon, lowStock: input.lowStock, points };
}

/**
 * Point 70 — indicative repayment capacity: at most a third of the average monthly margin of the last 6 months
 * (a usual prudence ratio, not a bank decision), and the monthly instalment of a loan at a constant rate.
 */
export function repaymentCapacity(months: readonly { margin: number }[], loan?: { amount: number; annualRatePct: number; termMonths: number }) {
  const recent = months.slice(-6);
  const avgMargin = recent.length ? Math.round(recent.reduce((s, m) => s + m.margin, 0) / recent.length) : 0;
  const maxInstalment = Math.max(0, Math.floor(avgMargin / 3));
  if (!loan || loan.amount <= 0 || loan.termMonths <= 0) return { avgMargin, maxInstalment, instalment: null, affordable: null };
  const r = loan.annualRatePct / 1200;
  const instalment = Math.ceil(r ? (loan.amount * r) / (1 - (1 + r) ** -loan.termMonths) : loan.amount / loan.termMonths);
  return { avgMargin, maxInstalment, instalment, affordable: instalment <= maxInstalment };
}
