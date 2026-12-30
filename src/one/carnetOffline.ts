// Carnet hors connexion (cahier du 17 déc. 2026, OFF-01 à OFF-05) : règles pures, navigateur.
// Une opération saisie sans réseau est gardée chiffrée dans le coffre de l'appareil (offlineVault.ts), avec la
// référence qu'elle avait à l'écran. Le serveur reconnaît cette référence : un renvoi rend l'opération déjà
// écrite, jamais une seconde. Rien ne part sans une demande de la personne ; clôture et annulation attendent le réseau.
import { stockSelectionError, type StockArticle } from './carnetStock';
import { ACCOUNTS, receivedTotal, type Account, type CarnetOp, type CarnetState, type OpInput, type OpKind } from './carnet';

export const CARNET_DRAFT_MAX = 60;
/** Ce qui peut attendre le réseau. Clôturer ou annuler demande les chiffres confirmés du serveur. */
export const OFFLINE_KINDS = ['SALE', 'EXPENSE', 'SETTLEMENT', 'OPENING', 'OWNER_IN', 'OWNER_OUT', 'TRANSFER'] as const satisfies readonly OpKind[];
export const keepable = (kind: string): kind is typeof OFFLINE_KINDS[number] => (OFFLINE_KINDS as readonly string[]).includes(kind);

export type CarnetDraftState = 'QUEUED' | 'SYNC_CHECK' | 'UNKNOWN_RESULT' | 'REJECTED';
export const CARNET_DRAFT_LABELS: Record<CarnetDraftState, string> = {
  QUEUED: 'Prête à envoyer', SYNC_CHECK: 'Envoi en cours', UNKNOWN_RESULT: 'Envoi interrompu : à renvoyer', REJECTED: 'Refusée : à corriger',
};
export interface CarnetDraft {
  /** Référence de saisie (clientRef) : la même à chaque envoi. */
  id: string; userId: string; businessId: string; savedAt: string; updatedAt: string; state: CarnetDraftState;
  message?: string | undefined; input: OpInput;
}

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? v as Loose : {});
const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const n = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0);
const account = (v: unknown): Account | null => ((ACCOUNTS as readonly string[]).includes(v as string) ? v as Account : null);

/** Liste blanche avant stockage et avant envoi : seulement les champs que l'écran envoie pour ce type d'opération. */
export function sanitizeCarnetInput(raw: unknown): OpInput | null {
  const o = obj(raw);
  const clientRef = s(o['clientRef'], 64), kind = s(o['kind'], 20);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientRef) || !keepable(kind)) return null;
  const head = { clientRef, kind, opDate: s(o['opDate'], 10), amount: n(o['amount']), label: s(o['label'], 200).trim() };
  if (kind === 'SALE') {
    const stockId = s(o['stockId'], 64);
    const selection = stockId || o['stockQuantity'] != null ? { stockId, stockQuantity: o['stockQuantity'] as number } : {};
    if (stockSelectionError(selection, kind)) return null;
    const r = obj(o['received']); const dueDate = s(o['dueDate'], 10);
    return { ...head, ...selection, received: { CASH: n(r['CASH']), MOBILE: n(r['MOBILE']), BANK: n(r['BANK']) }, customer: s(o['customer'], 120).trim(), ...(dueDate ? { dueDate } : {}) };
  }
  if (kind === 'TRANSFER') return { ...head, account: account(o['account']), toAccount: account(o['toAccount']) };
  // Règlement : le serveur le rattache lui-même aux ventes les plus anciennes au moment de l'envoi.
  if (kind === 'SETTLEMENT') return { ...head, account: account(o['account']), customer: s(o['customer'], 120).trim() };
  return { ...head, account: account(o['account']) };
}

export function sanitizeCarnetDraft(raw: unknown): CarnetDraft | null {
  const o = obj(raw); const input = sanitizeCarnetInput(o['input']);
  if (!input || o['id'] !== input.clientRef || typeof o['userId'] !== 'string' || !o['userId'] || typeof o['businessId'] !== 'string' || !o['businessId']) return null;
  const state = (Object.keys(CARNET_DRAFT_LABELS) as CarnetDraftState[]).includes(o['state'] as CarnetDraftState) ? o['state'] as CarnetDraftState : 'QUEUED';
  const at = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : new Date().toISOString());
  return { id: input.clientRef, userId: o['userId'].slice(0, 64), businessId: o['businessId'].slice(0, 64), savedAt: at(o['savedAt']), updatedAt: at(o['updatedAt']), state, message: typeof o['message'] === 'string' ? o['message'].slice(0, 300) : undefined, input };
}

export type CarnetSendResult = { ok: true } | { ok: false; status?: number | undefined; code?: string | undefined; message?: string | undefined };

/** État après un envoi. 'SENT' = écrite dans le carnet (elle est alors effacée de l'appareil). */
export function nextCarnetState(r: CarnetSendResult): CarnetDraftState | 'SENT' {
  if (r.ok) return 'SENT';
  // Refus du rôle caissier : c'est l'opération elle-même (jour passé, compte non permis), elle doit être corrigée.
  if (r.code === 'CASHIER_LIMITED') return 'REJECTED';
  // Rien n'a été écrit et l'opération n'y est pour rien : session, abonnement, droit, carnet occupé.
  if (r.code === 'OFFLINE' || r.code === 'BUSY' || r.status === 401 || r.status === 402 || r.status === 403 || r.status === 428 || r.status === 429) return 'QUEUED';
  if (!r.status || r.status >= 500 || r.status === 408 || r.code === 'UNKNOWN_RESULT') return 'UNKNOWN_RESULT';
  return 'REJECTED';
}

/** Un nouvel essai sans réseau ne prouve rien sur le précédent : une opération peut-être écrite reste marquée ainsi. */
export const afterRetry = (before: CarnetDraftState, next: CarnetDraftState): CarnetDraftState =>
  next === 'QUEUED' && (before === 'UNKNOWN_RESULT' || before === 'SYNC_CHECK') ? 'UNKNOWN_RESULT' : next;

/**
 * Le caissier écrit seulement la journée en cours. Une opération d'un jour passé dont on sait qu'elle n'est pas partie
 * peut être redatée, sur sa demande ; une opération peut-être écrite est d'abord renvoyée telle quelle.
 */
export const canRedate = (d: Pick<CarnetDraft, 'state' | 'input'>, today: string) => d.input.opDate < today && (d.state === 'QUEUED' || d.state === 'REJECTED');
/** Même référence (jamais deux fois) ; le jour d'origine reste dans le libellé. */
export function redateCarnetInput(i: OpInput, today: string): OpInput {
  if (i.opDate >= today) return i;
  const old = (i.label ?? '').trim();
  const note = `(du ${i.opDate.slice(8, 10)}/${i.opDate.slice(5, 7)})`;
  const label = /\(du \d\d\/\d\d\)$/.test(old) ? old : [old.slice(0, 199 - note.length).trim(), note].filter(Boolean).join(' ');
  return { ...i, opDate: today, label, ...(i.dueDate && i.dueDate < today ? { dueDate: today } : {}) };
}

/** OFF-05 : ce qui attend l'envoi est compté à part, jamais ajouté aux chiffres confirmés. */
export function pendingTotals(drafts: readonly Pick<CarnetDraft, 'input'>[]) {
  const t = { count: drafts.length, sold: 0, received: 0, spent: 0, credit: 0 };
  for (const { input: i } of drafts) {
    if (i.kind === 'SALE') { const got = receivedTotal(i.received); t.sold += i.amount; t.received += got; t.credit += i.amount - got; }
    else if (i.kind === 'SETTLEMENT') t.received += i.amount;
    else if (i.kind === 'EXPENSE') t.spent += i.amount;
  }
  return t;
}

// ---- Dernière copie des chiffres confirmés (lecture sans réseau) ----
export type CarnetView = {
  stock?: StockArticle[];
  currency: string; today: string; lastKnownAt?: string | null; state: CarnetState; day: { sold: number; received: number; spent: number; credit: number; net: number; count: number };
  ops: CarnetOp[]; total: number; canWrite: boolean; maxPhotos?: number;
  /** Cashier access (cashier.ts): till operations of the day only. */
  cashier?: boolean;
  /** Invoices already written in the carnet (salesChain.ts): not expected a second time. */
  invoiceLinks?: string[];
};
export type CarnetViewCopy = { savedAt: string; view: CarnetView };
export const COPY_OPS = 40;

/** Copie gardée : les chiffres et les dernières opérations affichées, sans les photos. */
export function compactView(v: CarnetView, now = new Date()): CarnetViewCopy {
  return { savedAt: now.toISOString(), view: { ...(v.stock ? { stock: v.stock } : {}), ...(v.lastKnownAt ? { lastKnownAt: v.lastKnownAt } : {}), currency: v.currency, today: v.today, state: v.state, day: v.day, total: v.total, canWrite: v.canWrite, ...(v.cashier ? { cashier: true } : {}), ...(v.invoiceLinks ? { invoiceLinks: v.invoiceLinks } : {}), ops: v.ops.slice(0, COPY_OPS).map(({ photos: _photos, ...o }) => o) } };
}
export const isViewCopy = (v: unknown): v is CarnetViewCopy => {
  const o = obj(v), view = obj(o['view']), state = obj(view['state']);
  return typeof o['savedAt'] === 'string' && typeof view['currency'] === 'string' && Array.isArray(view['ops']) && typeof obj(state['balances'])['CASH'] === 'number' && Array.isArray(state['receivables']);
};
/** La copie relue un autre jour : les soldes restent ceux de la copie, les chiffres « aujourd'hui » repartent de zéro. */
export function staleView(copy: CarnetViewCopy, today: string): CarnetView {
  const v = copy.view;
  return v.today === today ? v : { ...v, today, day: { sold: 0, received: 0, spent: 0, credit: 0, net: 0, count: 0 } };
}
