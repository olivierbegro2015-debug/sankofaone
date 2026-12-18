// Engine routes of the carnet de la journée (rules in carnet.ts). Module Gérer: proven registration, then an active
// TPE/PME subscription for this business (owner's choice of 16 Nov. 2026, confirmed 18 Dec.); admins bypass.
// Rows are append-only; seq makes two simultaneous writes retry, client_ref + payload hash make a replay harmless.
import { CARNET_VERSION, carnetState, daySummary, payloadKey, prepareOp, type Account, type CarnetOp, type OpInput } from './carnet';
import { COUNTRIES } from './countries';
import { fail, object } from './engineBase.server';
import { sha256Hex } from './hash';
import { readPages } from './pagedRead';
import type { Business } from './types';
import type { EngineContext } from './engineContext.server';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
const toOp = (r: Row): CarnetOp => ({
  id: r.id, seq: r.seq, clientRef: r.client_ref, kind: r.kind, opDate: r.op_date, recordedAt: r.recorded_at, currency: r.currency, amount: Number(r.amount),
  received: r.received ?? {}, account: r.account, toAccount: r.to_account, customer: r.customer, allocations: r.allocations ?? [], label: r.label, reason: r.reason,
  cancelsId: r.cancels_id, expected: r.expected === null ? null : Number(r.expected), author: r.author_name,
});

export async function assertCarnetAccess(ctx: EngineContext, business: Business) {
  const { data: staff, error: staffErr } = await ctx.db.rpc('has_role', { _user_id: ctx.actor.id, _role: 'admin' });
  if (staffErr) throw new Error(`role check ${staffErr.code}`);
  if (staff) return;
  const { data: forms, error: formsErr } = await ctx.db.from('records').select('kind,status').eq('business_id', business.id).eq('kind', 'formalizations');
  if (formsErr) throw new Error(`formalization read ${formsErr.code}`);
  const { companyFormed, moduleAllowed, KIND_MODULE } = await import('./payments');
  if (!companyFormed((forms ?? []) as { kind: string; status: string }[])) fail(403, 'COMPANY_NOT_FORMED', 'Termine d’abord la création de ton entreprise (immatriculation réalisée) avant d’utiliser ce module.');
  const { status } = await (await import('./subscription.server')).loadSubscription(ctx.db, business.id);
  if (status.state === 'PAUSED') fail(402, 'SUBSCRIPTION_PAUSED', 'Ton abonnement est en pause. Reprends-le pour utiliser le carnet.');
  if (!moduleAllowed(status.plan, KIND_MODULE['carnet'] ?? 'manage')) fail(402, 'SUBSCRIPTION_REQUIRED', 'Le carnet est réservé aux abonnés TPE ou PME.');
}

/** Latest date accepted: tomorrow in UTC, so an evening entry east of Greenwich is not refused as « future ». */
const latestDate = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const RECENT_DAYS = 45;

function parseInput(body: unknown): OpInput {
  const o = object(body);
  const num = (v: unknown) => typeof v === 'number' ? v : Number.NaN;
  const str = (v: unknown) => typeof v === 'string' ? v : '';
  const rec = o.received && typeof o.received === 'object' && !Array.isArray(o.received) ? o.received as Record<string, unknown> : null;
  return {
    clientRef: str(o.clientRef), kind: str(o.kind) as OpInput['kind'], opDate: str(o.opDate), amount: num(o.amount),
    ...(rec ? { received: { ...(rec['CASH'] !== undefined ? { CASH: num(rec['CASH']) } : {}), ...(rec['MOBILE'] !== undefined ? { MOBILE: num(rec['MOBILE']) } : {}), ...(rec['BANK'] !== undefined ? { BANK: num(rec['BANK']) } : {}) } } : {}),
    account: (str(o.account) || null) as Account | null, toAccount: (str(o.toAccount) || null) as Account | null,
    customer: str(o.customer), label: str(o.label), reason: str(o.reason), cancelsId: str(o.cancelsId) || null,
    ...(Array.isArray(o.allocations) ? { allocations: o.allocations.slice(0, 50).map((a: unknown) => { const x = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>; return { saleId: str(x['saleId']), amount: num(x['amount']) }; }) } : {}),
  };
}

export async function carnetRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  await assertCarnetAccess(ctx, business);
  const currency = COUNTRIES.find(c => c.code === business.country)?.currency ?? 'XOF';
  const load = async () => (await readPages((a, b) => q(db.from('carnet_ops').select('*').eq('business_id', business.id).order('seq').range(a, b)) as Promise<Row[]>, 5_000_000)).map(toOp);
  const view = (ops: CarnetOp[]) => {
    const today = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
    // Recent operations only on screen; the figures above are computed on the whole carnet.
    return { currency, today, state: carnetState(ops), day: daySummary(ops, today), ops: ops.filter(o => o.opDate >= from).reverse(), total: ops.length, canWrite: business.role === 'OWNER', version: CARNET_VERSION };
  };
  if (method === 'GET' && !parts[3]) return view(await load());
  if (method !== 'POST' || parts[3]) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  if (business.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Seul le dirigeant écrit dans le carnet.');
  const input = parseInput(body);
  const hash = await sha256Hex(payloadKey(input));
  for (let attempt = 0; attempt < 4; attempt++) {
    const ops = await load();
    // Replay (API-02): same reference and same content → the first result; same reference, other content → refused, nothing written.
    const { data: same, error: sameErr } = await db.from('carnet_ops').select('id,payload_hash').eq('business_id', business.id).eq('client_ref', input.clientRef).maybeSingle();
    if (sameErr) throw new Error(`carnet replay read ${sameErr.code}`);
    if (same) {
      if (same.payload_hash !== hash) fail(409, 'REPLAY_CONFLICT', 'Cette saisie a déjà été envoyée avec d’autres valeurs. Recharge le carnet avant de recommencer.');
      return { ...view(ops), op: ops.find(o => o.id === same.id), replayed: true };
    }
    const r = prepareOp(ops, input, latestDate(), currency);
    if ('error' in r) fail(422, 'INVALID_INPUT', r.error.message, { field: r.error.field });
    const p = r.op;
    // Next rank from the database itself, never from the rows read above.
    const { data: top, error: topErr } = await db.from('carnet_ops').select('seq').eq('business_id', business.id).order('seq', { ascending: false }).limit(1).maybeSingle();
    if (topErr) throw new Error(`carnet rank read ${topErr.code}`);
    const { data: row, error } = await db.from('carnet_ops').insert({
      business_id: business.id, seq: Number(top?.seq ?? 0) + 1, client_ref: p.clientRef, payload_hash: hash, kind: p.kind, op_date: p.opDate, currency: p.currency,
      amount: p.amount, received: p.received, account: p.account, to_account: p.toAccount, customer: p.customer.slice(0, 120), allocations: p.allocations, label: p.label, reason: p.reason,
      cancels_id: p.cancelsId, expected: p.expected, rules_version: CARNET_VERSION, author_id: actor.id, author_name: actor.name.slice(0, 200) || 'Dirigeant',
    }).select('*').single();
    if (!error) { const op = toOp(row); return { ...view([...ops, op]), op, replayed: false }; }
    // 23505: another write took this rank (or this reference) meanwhile → read again and re-check everything.
    if (error.code !== '23505') { console.error('carnet insert', error.code); fail(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.'); }
  }
  fail(409, 'BUSY', 'Le carnet est en cours d’écriture sur un autre appareil. Réessaie dans un instant.');
}
