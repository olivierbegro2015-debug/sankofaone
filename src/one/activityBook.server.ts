// Engine routes of the private activity book (AUDCG art. 31-32). Paid TPE/PME subscribers of this business only
// (checked here on every read and write; admins bypass); OHADA countries only; rows are append-only.
import { bookOffered, chronological, correctionFor, entryError, exportBook, totals, type CashEntry } from './activityBook';
import { COUNTRIES } from './countries';
import { fail, object } from './engineBase.server';
import type { Business } from './types';
import type { EngineContext } from './engineContext.server';
import { readPages } from './pagedRead';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
const toEntry = (r: Row): CashEntry => ({ id: r.id, operationDate: r.operation_date, recordedAt: r.recorded_at, nature: r.nature, counterpart: r.counterpart, amount: Number(r.amount), currency: r.currency, payment: r.payment, label: r.label, author: r.author_name, ...(r.corrects_id ? { correctsId: r.corrects_id } : {}) });

export async function assertBookAccess(ctx: EngineContext, business: Business) {
  if (!bookOffered(business.country)) fail(409, 'NOT_OFFERED', 'Ce livre suit l’Acte uniforme OHADA : il n’est pas proposé dans ce pays.');
  const { data: staff, error: staffErr } = await ctx.db.rpc('has_role', { _user_id: ctx.actor.id, _role: 'admin' });
  // Unreadable role: stop instead of treating an admin as a client (or the reverse).
  if (staffErr) throw new Error(`role check ${staffErr.code}`);
  if (staff) return;
  // Module Gérer : immatriculation prouvée d'abord, comme les autres outils du module (rules in payments.ts).
  const { data: forms, error: formsErr } = await ctx.db.from('records').select('kind,status').eq('business_id', business.id).eq('kind', 'formalizations');
  if (formsErr) throw new Error(`formalization read ${formsErr.code}`);
  const { companyFormed } = await import('./payments');
  if (!companyFormed((forms ?? []) as { kind: string; status: string }[])) fail(403, 'COMPANY_NOT_FORMED', 'Termine d’abord la création de ton entreprise (immatriculation réalisée) avant d’utiliser ce module.');
  const { status } = await (await import('./subscription.server')).loadSubscription(ctx.db, business.id);
  if (status.state === 'PAUSED') fail(402, 'SUBSCRIPTION_PAUSED', 'Ton abonnement est en pause. Reprends-le pour utiliser le livre.');
  if (status.plan !== 'TPE' && status.plan !== 'PME') fail(402, 'SUBSCRIPTION_REQUIRED', 'Le livre privé d’activité est réservé aux abonnés TPE ou PME.');
}

export async function activityBookRoutes(ctx: EngineContext, business: Business, method: string, parts: string[], body: unknown, whatsappCreationId?: string): Promise<unknown> {
  const { db, actor, q } = ctx;
  await assertBookAccess(ctx, business);
  const load = async () => (await readPages((a, b) => q(db.from('activity_book_entries').select('*').eq('business_id', business.id).order('operation_date').order('recorded_at').order('id').range(a, b)) as Promise<Row[]>)).map(toEntry);
  if (method === 'GET' && !parts[3]) { const rows = chronological(await load()); return { entries: rows, totals: totals(rows), currency: COUNTRIES.find(c => c.code === business.country)?.currency }; }
  if (method === 'GET' && parts[3] === 'export') {
    const u = object(body ?? {}); const today = new Date().toISOString().slice(0, 10);
    return exportBook(await load(), business.country, typeof u.from === 'string' ? u.from : '0000-01-01', typeof u.to === 'string' ? u.to : today);
  }
  if (business.role !== 'OWNER') fail(403, 'FORBIDDEN', 'Seul le dirigeant écrit dans le livre.');
  const today = new Date().toISOString().slice(0, 10);
  if (method === 'POST' && !parts[3]) {
    const { whatsappExisting } = await import('./whatsappCreation.server');
    const existing = await whatsappExisting(ctx, 'activity_book_entries', business.id, whatsappCreationId); if (existing) return toEntry(existing);
    const o = object(body);
    const e: CashEntry = { id: '', operationDate: String(o.operationDate ?? ''), recordedAt: '', nature: o.nature, counterpart: String(o.counterpart ?? '').trim(), amount: Number(o.amount), currency: String(o.currency ?? ''), payment: o.payment, label: String(o.label ?? '').trim(), author: actor.name };
    const err = entryError(e, business.country, today); if (err) fail(400, 'INVALID_INPUT', err);
    const row = await q(db.from('activity_book_entries').insert({ ...(whatsappCreationId ? { id: whatsappCreationId } : {}), business_id: business.id, operation_date: e.operationDate, nature: e.nature, counterpart: e.counterpart, amount: e.amount, currency: e.currency, payment: e.payment, label: e.label, author_id: actor.id, author_name: actor.name.slice(0, 200) }).select('*').single()) as Row;
    return toEntry(row);
  }
  if (method === 'POST' && parts[3] && parts[4] === 'correct') {
    const all = await load();
    const original = all.find(x => x.id === parts[3]); if (!original) fail(404, 'NOT_FOUND', 'Opération introuvable.');
    let c: CashEntry;
    try { c = correctionFor(original!, '', '', actor.name, all); } catch (er) { fail(409, 'CONFLICT', (er as Error).message); }
    const row = await q(db.from('activity_book_entries').insert({ business_id: business.id, operation_date: c!.operationDate, nature: c!.nature, counterpart: c!.counterpart, amount: c!.amount, currency: c!.currency, payment: c!.payment, label: c!.label, corrects_id: original!.id, author_id: actor.id, author_name: actor.name.slice(0, 200) }).select('*').single()) as Row;
    return toEntry(row);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
