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
