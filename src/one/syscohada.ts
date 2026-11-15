// Browser-safe simplified SYSCOHADA (révisé 2017) helpers: quick income/expense entries and summary statements.
// Version identifiers let a reviewer know which mapping produced a figure. Outputs are preparatory, to be checked by an accountant.
import type { LedgerEntry, LedgerLine } from './types';

export const SYSCOHADA_VERSION = 'SYSCOHADA-SIMPLE-2026-1';
export const VAT_RATE_CI = 0.18; // TVA Côte d'Ivoire, taux normal

export const ACCOUNTS: Record<string, string> = {
  '101': 'Capital social', '401': 'Fournisseurs', '411': 'Clients', '421': 'Personnel, rémunérations dues',
  '4431': 'TVA facturée sur ventes', '4452': 'TVA récupérable sur achats', '521': 'Banque', '571': 'Caisse', '585': 'Mobile Money',
  '601': 'Achats de marchandises', '605': 'Autres achats (eau, électricité, fournitures)', '622': 'Locations et loyers', '624': 'Entretien et réparations',
  '626': 'Frais de télécommunication', '628': 'Frais divers', '641': 'Impôts et taxes', '661': 'Rémunérations du personnel',
  '701': 'Ventes de marchandises', '706': 'Prestations de services',
};

export type QuickKind = 'SALE_GOODS' | 'SALE_SERVICE' | 'PURCHASE_GOODS' | 'SUPPLIES' | 'RENT' | 'TELECOM' | 'SALARY' | 'TAXES' | 'OTHER_EXPENSE' | 'CAPITAL';
export type PayMode = '571' | '521' | '585' | 'CREDIT';
export const QUICK_OPERATIONS: { kind: QuickKind; label: string; income: boolean; account: string; vat: boolean }[] = [
  { kind: 'SALE_GOODS', label: 'Vente de marchandises', income: true, account: '701', vat: true },
  { kind: 'SALE_SERVICE', label: 'Prestation de services', income: true, account: '706', vat: true },
  { kind: 'PURCHASE_GOODS', label: 'Achat de marchandises', income: false, account: '601', vat: true },
  { kind: 'SUPPLIES', label: 'Fournitures, eau, électricité', income: false, account: '605', vat: true },
  { kind: 'RENT', label: 'Loyer', income: false, account: '622', vat: false },
  { kind: 'TELECOM', label: 'Téléphone et internet', income: false, account: '626', vat: true },
  { kind: 'SALARY', label: 'Salaires', income: false, account: '661', vat: false },
  { kind: 'TAXES', label: 'Impôts et taxes', income: false, account: '641', vat: false },
  { kind: 'OTHER_EXPENSE', label: 'Autre dépense', income: false, account: '628', vat: false },
  { kind: 'CAPITAL', label: 'Apport en capital', income: true, account: '101', vat: false },
];
export const PAY_MODES: { value: PayMode; label: string }[] = [
  { value: '571', label: 'Espèces (caisse)' }, { value: '585', label: 'Mobile Money' }, { value: '521', label: 'Banque' }, { value: 'CREDIT', label: 'À crédit (client ou fournisseur)' },
];

/** Turn a plain "I sold / I paid X" into balanced SYSCOHADA lines. amountTTC is the amount actually paid or received. */
/** Pays où la TVA automatique est vérifiée (taux normal). Ailleurs : taux à confirmer, aucune TVA calculée automatiquement. */
export const AUTO_VAT_COUNTRIES = ['CI'] as const;
export const autoVat = (country: string) => (AUTO_VAT_COUNTRIES as readonly string[]).includes(country.toUpperCase());

export function quickLines(kind: QuickKind, amountTTC: number, pay: PayMode, withVat: boolean, label: string, country: string): LedgerLine[] {
  const op = QUICK_OPERATIONS.find(o => o.kind === kind);
  if (!op || !Number.isSafeInteger(amountTTC) || amountTTC <= 0) return [];
  const vat = op.vat && withVat && autoVat(country) ? Math.round(amountTTC - amountTTC / (1 + VAT_RATE_CI)) : 0;
  const ht = amountTTC - vat;
  const counter = pay === 'CREDIT' ? (op.income ? '411' : kind === 'SALARY' ? '421' : '401') : pay;
  const l = (account: string, debit: number, credit: number): LedgerLine => ({ account, label, debit, credit });
  if (op.income) return [l(counter, amountTTC, 0), l(op.account, 0, ht), ...(vat ? [l('4431', 0, vat)] : [])];
  return [l(op.account, ht, 0), ...(vat ? [l('4452', vat, 0)] : []), l(counter, 0, amountTTC)];
}

export type Statements = {
  income: number; expenses: number; result: number;
  incomeByAccount: { account: string; label: string; amount: number }[];
  expensesByAccount: { account: string; label: string; amount: number }[];
  vatCollected: number; vatDeductible: number; vatDue: number;
  treasury: number; receivables: number; payables: number; capital: number;
  entries: number;
};

/** Summary income statement, simplified balance and VAT position from the given entries. */
export function statements(entries: LedgerEntry[], from?: string, to?: string): Statements {
  const bal = new Map<string, number>(); // debit − credit
  const kept = entries.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  for (const e of kept) for (const line of e.lines) bal.set(line.account, (bal.get(line.account) ?? 0) + line.debit - line.credit);
  const sum = (pred: (a: string) => boolean, sign: 1 | -1) => [...bal].filter(([a]) => pred(a)).reduce((t, [, v]) => t + sign * v, 0);
  const group = (cls: string, sign: 1 | -1) => [...bal].filter(([a]) => a.startsWith(cls)).map(([account, v]) => ({ account, label: ACCOUNTS[account] ?? ACCOUNTS[account.slice(0, 3)] ?? `Compte ${account}`, amount: sign * v })).filter(x => x.amount !== 0).sort((a, b) => b.amount - a.amount);
  const income = sum(a => a.startsWith('7'), -1), expenses = sum(a => a.startsWith('6'), 1);
  const vatCollected = sum(a => a.startsWith('443'), -1), vatDeductible = sum(a => a.startsWith('445'), 1);
  // Positions du bilan (trésorerie, créances, dettes, capital) : cumul jusqu'à la date de fin, soldes d'ouverture compris.
  const closing = new Map<string, number>();
  for (const e of entries) if (!to || e.date <= to) for (const line of e.lines) closing.set(line.account, (closing.get(line.account) ?? 0) + line.debit - line.credit);
  const position = (pred: (a: string) => boolean, sign: 1 | -1) => [...closing].filter(([a]) => pred(a)).reduce((t, [, v]) => t + sign * v, 0);
  return {
    income, expenses, result: income - expenses,
    incomeByAccount: group('7', -1), expensesByAccount: group('6', 1),
    vatCollected, vatDeductible, vatDue: vatCollected - vatDeductible,
    treasury: position(a => a.startsWith('5'), 1), receivables: position(a => a.startsWith('41'), 1),
    payables: position(a => a.startsWith('40') || a.startsWith('42'), -1), capital: position(a => a.startsWith('10'), -1),
    entries: kept.length,
  };
}
