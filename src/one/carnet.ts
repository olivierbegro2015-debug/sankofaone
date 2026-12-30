// Carnet de la journée (cahier des charges du 17 déc. 2026, fiches GER, DAT-03, API-01/02) — browser-safe, pure rules.
// The carnet is a list of append-only operations; every figure (cash, sold, received, still owed) is recomputed from it.
// A mistake is never edited: a CANCEL operation with a reason neutralises the original, which stays visible.
// Cash flow only: no margin or profit is derived here (the cost of goods is unknown to the carnet).

import { stockSelectionError, type StockSelection } from './carnetStock';
import { isCalendarDate as isDate } from './businessDay';
export const CARNET_VERSION = 'CARNET-2026-12-29';
export const ACCOUNTS = ['CASH', 'MOBILE', 'BANK'] as const;
export type Account = typeof ACCOUNTS[number];
export const ACCOUNT_LABEL: Record<Account, string> = { CASH: 'Caisse', MOBILE: 'Mobile Money', BANK: 'Banque' };
export const KINDS = ['OPENING', 'SALE', 'EXPENSE', 'OWNER_IN', 'OWNER_OUT', 'TRANSFER', 'SETTLEMENT', 'CLOSE', 'CANCEL'] as const;
export type OpKind = typeof KINDS[number];
export const KIND_LABEL: Record<OpKind, string> = {
  OPENING: 'Argent de départ', SALE: 'Vente', EXPENSE: 'Dépense', OWNER_IN: 'Versement personnel', OWNER_OUT: 'Retrait personnel',
  TRANSFER: 'Transfert', SETTLEMENT: 'Règlement d’un client', CLOSE: 'Clôture de la journée', CANCEL: 'Annulation',
};
export const MAX_AMOUNT = 1_000_000_000_000;

export type Allocation = { saleId: string; amount: number };
export type Received = Partial<Record<Account, number>>;
export type CarnetOp = StockSelection & {
  stockBefore?: number | null; stockAfter?: number | null; stockWarning?: boolean;
  id: string; seq: number; clientRef: string; kind: OpKind; opDate: string; recordedAt: string; currency: string;
  /** SALE: amount sold. CLOSE: cash counted. CANCEL: 0. Otherwise the amount moved. */
  amount: number; received: Received; account: Account | null; toAccount: Account | null; customer: string;
  allocations: Allocation[]; label: string; reason: string; cancelsId: string | null;
  /** CLOSE only: theoretical cash frozen at closing time. */
  expected: number | null; author: string;
  /** SALE with money still owed: the day the customer promised to pay (optional). */
  dueDate?: string | null;
  /** Photos joined to the operation (evidence only, never part of the figures). */
  photos?: { id: string; opId: string; docType: string }[];
};
export type OpInput = StockSelection & {
  clientRef: string; kind: OpKind; opDate: string; amount: number; received?: Received; account?: Account | null; toAccount?: Account | null;
  customer?: string; allocations?: Allocation[]; label?: string; reason?: string; cancelsId?: string | null; dueDate?: string | null;
};
/** Field to correct + plain message (API convention of the cahier: 422 with the field). */
export type FieldError = { field: string; message: string };

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);
const err = (field: string, message: string): FieldError => ({ field, message });
/** Same customer whatever the capitals, accents or spaces typed. */
export const customerKey = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const receivedTotal = (r: Received | undefined) => ACCOUNTS.reduce((s, a) => s + (r?.[a] ?? 0), 0);

/** Checks that need no history: shape, amounts, date, who owes. `today` is the latest date accepted. */
export function inputError(i: OpInput, today: string): FieldError | null {
  const stockError = stockSelectionError(i, i.kind); if (stockError) return err('stockQuantity', stockError);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(i.clientRef)) return err('clientRef', 'Référence de saisie invalide.');
  if (!(KINDS as readonly string[]).includes(i.kind)) return err('kind', 'Type d’opération inconnu.');
  if (!isDate(i.opDate)) return err('opDate', 'Indique la date de l’opération.');
  if (i.opDate > today) return err('opDate', 'La date ne peut pas être dans le futur.');
  if ((i.label ?? '').length > 200) return err('label', 'Le libellé est trop long.');
  if ((i.customer ?? '').length > 120) return err('customer', 'Le nom du client est trop long.');
  if ((i.reason ?? '').length > 300) return err('reason', 'Le motif est trop long.');
  if (i.kind === 'CANCEL') {
    if (!i.cancelsId) return err('cancelsId', 'Indique l’opération à annuler.');
    if ((i.reason ?? '').trim().length < 3) return err('reason', 'Explique en quelques mots pourquoi tu annules.');
    return i.amount === 0 ? null : err('amount', 'Une annulation ne porte pas de montant.');
  }
  if (!whole(i.amount) || i.amount < 0 || i.amount > MAX_AMOUNT) return err('amount', 'Écris le montant en chiffres, sans virgule.');
  if (i.kind === 'CLOSE') return null; // counting 0 in the cash box is a valid count
  if (i.amount === 0) return err('amount', 'Un montant à zéro ne s’enregistre pas : écris le montant réel, même petit.');
  if (i.kind === 'SALE') {
    for (const a of ACCOUNTS) { const v = i.received?.[a]; if (v !== undefined && (!whole(v) || v < 0)) return err('received', 'Le montant reçu doit être un nombre entier.'); }
    const got = receivedTotal(i.received);
    if (got > i.amount) return err('received', 'Tu ne peux pas avoir reçu plus que le montant de la vente.');
    if (got < i.amount && customerKey(i.customer ?? '').length < 2) return err('customer', 'Il reste de l’argent à recevoir : écris le nom ou le contact du client.');
    if (i.dueDate) {
      if (got >= i.amount) return err('dueDate', 'Une date de paiement ne sert que s’il reste de l’argent à recevoir.');
      if (!isDate(i.dueDate) || i.dueDate < i.opDate) return err('dueDate', 'La date de paiement doit être le jour de la vente ou après.');
    }
    return null;
  }
  if (!i.account || !(ACCOUNTS as readonly string[]).includes(i.account)) return err('account', 'Choisis la caisse, le Mobile Money ou la banque.');
  if (i.kind === 'TRANSFER') {
    if (!i.toAccount || !(ACCOUNTS as readonly string[]).includes(i.toAccount)) return err('toAccount', 'Choisis où va l’argent.');
    if (i.toAccount === i.account) return err('toAccount', 'Choisis deux comptes différents.');
  }
  if (i.kind === 'SETTLEMENT') {
    if (customerKey(i.customer ?? '').length < 2) return err('customer', 'Écris le nom du client qui te paie.');
    let sum = 0; const seen = new Set<string>();
    for (const a of i.allocations ?? []) {
      if (!a || typeof a.saleId !== 'string' || !whole(a.amount) || a.amount <= 0 || seen.has(a.saleId)) return err('allocations', 'Affectation du règlement invalide.');
      seen.add(a.saleId); sum += a.amount;
    }
    if (sum > i.amount) return err('allocations', 'Tu ne peux pas affecter plus que le montant reçu.');
  }
  return null;
}

export type OpenSale = { saleId: string; opDate: string; customer: string; label: string; amount: number; due: number; /** Promised payment day, when the owner wrote one. */ dueDate: string | null };
export type Receivable = { key: string; customer: string; due: number; sales: OpenSale[]; /** Paid but not matched to a sale yet. */ credit: number };
export type CarnetState = {
  balances: Record<Account, number>; receivables: Receivable[]; totalDue: number; totalCredit: number;
  /** Last closed day: nothing can be written on or before it. */
  closedThrough: string | null;
  lastClose: { id: string; opDate: string; counted: number; expected: number; gap: number; reason: string } | null;
};

/** Operations that still count: cancelled ones and the cancellations themselves are left out. */
export function activeOps(ops: readonly CarnetOp[]): CarnetOp[] {
  const cancelled = new Set(ops.filter(o => o.kind === 'CANCEL' && o.cancelsId).map(o => o.cancelsId as string));
  return ops.filter(o => o.kind !== 'CANCEL' && !cancelled.has(o.id));
}

/** `reductions` : avoirs émis après l’écriture d’une facture (voir salesChain.creditReductions), par vente. */
export function carnetState(ops: readonly CarnetOp[], reductions: ReadonlyMap<string, number> = new Map()): CarnetState {
  const act = activeOps(ops);
  const balances: Record<Account, number> = { CASH: 0, MOBILE: 0, BANK: 0 };
  const sales = new Map<string, OpenSale>();
  const credit = new Map<string, { customer: string; amount: number }>();
  for (const o of act) {
    if (o.kind === 'SALE') {
      for (const a of ACCOUNTS) balances[a] += o.received[a] ?? 0;
      sales.set(o.id, { saleId: o.id, opDate: o.opDate, customer: o.customer, label: o.label, amount: o.amount, due: o.amount - receivedTotal(o.received) - (reductions.get(o.id) ?? 0), dueDate: o.dueDate ?? null });
    } else if (o.kind === 'OPENING' || o.kind === 'OWNER_IN' || o.kind === 'SETTLEMENT') { if (o.account) balances[o.account] += o.amount; }
    else if (o.kind === 'EXPENSE' || o.kind === 'OWNER_OUT') { if (o.account) balances[o.account] -= o.amount; }
    else if (o.kind === 'TRANSFER') { if (o.account) balances[o.account] -= o.amount; if (o.toAccount) balances[o.toAccount] += o.amount; }
  }
  for (const o of act) if (o.kind === 'SETTLEMENT') {
    let left = o.amount;
    for (const a of o.allocations) { const s = sales.get(a.saleId); if (s) { s.due -= a.amount; left -= a.amount; } }
    if (left > 0) { const k = customerKey(o.customer); const c = credit.get(k) ?? { customer: o.customer, amount: 0 }; c.amount += left; credit.set(k, c); }
  }
  // Un avoir qui dépasse ce qui restait dû (client déjà payé) devient un trop-perçu à son nom ; aucun remboursement inventé.
  for (const s of sales.values()) if (s.due < 0 && reductions.has(s.saleId)) { const k = customerKey(s.customer); const c = credit.get(k) ?? { customer: s.customer, amount: 0 }; c.amount -= s.due; credit.set(k, c); s.due = 0; }
  const byCustomer = new Map<string, Receivable>();
  for (const s of sales.values()) if (s.due > 0) {
    const k = customerKey(s.customer); const r = byCustomer.get(k) ?? { key: k, customer: s.customer, due: 0, sales: [], credit: 0 };
    r.due += s.due; r.sales.push(s); byCustomer.set(k, r);
  }
  for (const [k, c] of credit) { const r = byCustomer.get(k) ?? { key: k, customer: c.customer, due: 0, sales: [], credit: 0 }; r.credit = c.amount; byCustomer.set(k, r); }
  const receivables = [...byCustomer.values()].map(r => ({ ...r, sales: r.sales.sort((a, b) => a.opDate.localeCompare(b.opDate) || a.saleId.localeCompare(b.saleId)) }))
    .sort((a, b) => b.due - a.due || a.key.localeCompare(b.key));
  const closes = act.filter(o => o.kind === 'CLOSE').sort((a, b) => a.opDate.localeCompare(b.opDate) || a.seq - b.seq);
  const last = closes[closes.length - 1];
  return {
    balances, receivables, totalDue: receivables.reduce((s, r) => s + r.due, 0), totalCredit: receivables.reduce((s, r) => s + r.credit, 0),
    closedThrough: last?.opDate ?? null,
    lastClose: last ? { id: last.id, opDate: last.opDate, counted: last.amount, expected: last.expected ?? 0, gap: last.amount - (last.expected ?? 0), reason: last.reason } : null,
  };
}

/** One day in three figures: sold, really received, paid out. `net` is money in minus money out, not a profit. */
export function daySummary(ops: readonly CarnetOp[], date: string) {
  const d = { sold: 0, received: 0, spent: 0, credit: 0, net: 0, count: 0 };
  for (const o of activeOps(ops)) if (o.opDate === date) {
    if (o.kind === 'SALE') { d.sold += o.amount; d.received += receivedTotal(o.received); d.credit += o.amount - receivedTotal(o.received); d.count++; }
    else if (o.kind === 'SETTLEMENT') { d.received += o.amount; d.count++; }
    else if (o.kind === 'EXPENSE') { d.spent += o.amount; d.count++; }
    else if (o.kind !== 'CLOSE') d.count++;
  }
  d.net = d.received - d.spent;
  return d;
}

/** Oldest unpaid sales of this customer first; what is left over stays as a credit to match later. */
export function autoAllocate(state: CarnetState, customer: string, amount: number): Allocation[] {
  const r = state.receivables.find(x => x.key === customerKey(customer)); const out: Allocation[] = []; let left = amount;
  for (const s of r?.sales ?? []) { if (left <= 0) break; const part = Math.min(left, s.due); out.push({ saleId: s.saleId, amount: part }); left -= part; }
  return out;
}

export type PreparedOp = Omit<CarnetOp, 'id' | 'seq' | 'recordedAt' | 'author'>;

/** Full check against the history, then the operation exactly as it will be stored. */
export function prepareOp(ops: readonly CarnetOp[], i: OpInput, today: string, currency: string, reductions?: ReadonlyMap<string, number>): { error: FieldError } | { op: PreparedOp } {
  const e = inputError(i, today); if (e) return { error: e };
  const state = carnetState(ops, reductions);
  const base: PreparedOp = { clientRef: i.clientRef, kind: i.kind, opDate: i.opDate, currency, amount: i.amount, received: {}, account: null, toAccount: null, customer: '', allocations: [], label: (i.label ?? '').trim(), reason: (i.reason ?? '').trim(), cancelsId: null, expected: null, dueDate: null };
  if (i.kind === 'CANCEL') {
    const target = ops.find(o => o.id === i.cancelsId);
    if (!target || target.kind === 'CANCEL') return { error: err('cancelsId', 'Opération introuvable.') };
    if (ops.some(o => o.kind === 'CANCEL' && o.cancelsId === target.id)) return { error: err('cancelsId', 'Cette opération est déjà annulée.') };
    if (target.kind === 'CLOSE') { if (state.lastClose?.id !== target.id) return { error: err('cancelsId', 'Seule la dernière clôture peut être rouverte.') }; }
    else if (state.closedThrough && target.opDate <= state.closedThrough) return { error: err('cancelsId', 'Cette journée est clôturée : rouvre-la d’abord, avec un motif.') };
    if (target.kind === 'SALE' && activeOps(ops).some(o => o.kind === 'SETTLEMENT' && o.allocations.some(a => a.saleId === target.id))) return { error: err('cancelsId', 'Un règlement est rattaché à cette vente : annule d’abord le règlement.') };
    return { op: { ...base, amount: 0, cancelsId: target.id } };
  }
  if (state.closedThrough && i.opDate <= state.closedThrough) return { error: err('opDate', `La journée du ${i.opDate} est clôturée : choisis une date après, ou rouvre la clôture avec un motif.`) };
  if (i.kind === 'CLOSE') {
    // The expected cash only counts what was written up to the closed day.
    const expected = carnetState(ops.filter(o => o.kind === 'CANCEL' || o.opDate <= i.opDate)).balances.CASH;
    if (activeOps(ops).some(o => o.kind !== 'CLOSE' && o.opDate > i.opDate)) return { error: err('opDate', 'Des opérations existent après cette date : clôture la journée la plus récente.') };
    return { op: { ...base, account: 'CASH', expected } };
  }
  if (i.kind === 'SALE') {
    const received: Received = {}; for (const a of ACCOUNTS) { const v = i.received?.[a] ?? 0; if (v > 0) received[a] = v; }
    return { op: { ...base, ...(i.stockId ? { stockId: i.stockId, stockQuantity: i.stockQuantity ?? null } : {}), received, customer: (i.customer ?? '').trim(), dueDate: i.dueDate || null } };
  }
  if (i.kind === 'TRANSFER') return { op: { ...base, account: i.account ?? null, toAccount: i.toAccount ?? null } };
  if (i.kind === 'SETTLEMENT') {
    const customer = (i.customer ?? '').trim();
    const allocations = i.allocations ?? autoAllocate(state, customer, i.amount);
    const open = new Map(state.receivables.flatMap(r => r.sales.map(s => [s.saleId, { s, key: r.key }] as const)));
    for (const a of allocations) {
      const hit = open.get(a.saleId);
      if (!hit || hit.key !== customerKey(customer)) return { error: err('allocations', 'Cette vente n’attend pas de règlement de ce client.') };
      if (a.amount > hit.s.due) return { error: err('allocations', 'Le règlement dépasse ce qui reste dû sur cette vente.') };
    }
    return { op: { ...base, account: i.account ?? null, customer, allocations } };
  }
  return { op: { ...base, account: i.account ?? null } };
}

/** Canonical text of a request, hashed by the server: same reference + same text = same operation, replayed safely. */
export function payloadKey(i: OpInput): string {
  const r = i.received ?? {};
  return JSON.stringify([i.kind, i.opDate, i.amount, ACCOUNTS.map(a => r[a] ?? 0), i.account ?? null, i.toAccount ?? null, customerKey(i.customer ?? ''),
    i.allocations ? [...i.allocations].sort((a, b) => a.saleId.localeCompare(b.saleId)).map(a => [a.saleId, a.amount]) : null, (i.label ?? '').trim(), (i.reason ?? '').trim(), i.cancelsId ?? null,
    // Added only when present, so requests recorded before the due date existed keep the same text.
    ...(i.kind === 'SALE' && i.dueDate ? [i.dueDate] : []),
    ...(i.stockId ? ['stock', i.stockId, i.stockQuantity] : [])]);
}

/** Text the owner sends himself to a customer who owes money (SANKOFA ONE never writes to the customer on its own). */
export const reminderMessage = (customer: string, due: string, business: string) =>
  `Bonjour ${customer}, il reste ${due} à régler à ${business}. Merci de me dire quand tu peux payer.`;

/** 7 or 30 days ahead (COP-04): the careful view ignores money still owed; the other one adds it, kept apart. */
/** COP-04 : horizons proposés pour la prévision de caisse. */
export const OUTLOOK_DAYS = [7, 30] as const;
export function cashOutlook(available: number, plannedOut: number, expectedIn: number) {
  const prudent = available - plannedOut;
  return { prudent, need: prudent < 0 ? -prudent : 0, withExpected: prudent + expectedIn, expectedIn };
}
