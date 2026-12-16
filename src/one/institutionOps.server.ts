// Back-office › Administrations : journal des opérations d'une fiche (Côte d'Ivoire). Toujours appelé à travers le
// moteur (rôle vérifié avant). Trace interne seulement : rien n'est déposé, payé ni envoyé au client d'ici.
import { fail, object } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { INSTITUTIONS, operationError, type Operation, type OperationInput } from './institutions';

type Scope = { global: boolean; countries: string[] };
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max + 1) : '');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const toOp = (r: Row): Operation => ({
  id: r.id, institutionId: r.institution_id, action: r.action, subject: r.subject, reference: r.reference, note: r.note,
  amountFcfa: r.amount_fcfa ?? null, dueOn: r.due_on ?? null, closes: r.closes ?? null, by: r.created_by_name, at: r.created_at,
});

/** Every reminder and « reminder done » row, page by page: an open reminder must never drop out of view behind newer rows. */
async function reminderRows(ctx: EngineContext, institutionId?: string): Promise<Row[]> {
  const { db, q } = ctx; const out: Row[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    let query = db.from('institution_operations').select('*').eq('country', 'CI').in('action', ['REMINDER', 'REMINDER_DONE']);
    if (institutionId) query = query.eq('institution_id', institutionId);
    const rows = await q(query.order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + 999)) as Row[];
    out.push(...rows); if (rows.length < 1000) break;
  }
  return out;
}

export async function institutionOpsRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  if (!scope.global && !scope.countries.includes('CI')) fail(403, 'FORBIDDEN', 'Ces fiches concernent la Côte d’Ivoire.');
  // GET admin/institution-ops : relances ouvertes de toutes les fiches (compteurs des cartes).
  if (!parts[2] && method === 'GET') {
    return { operations: (await reminderRows(ctx)).map(toOp) };
  }
  const institution = INSTITUTIONS.find(x => x.id === parts[2]);
  if (!institution) fail(404, 'NOT_FOUND', 'Administration inconnue.');
  if (method === 'GET') {
    const rows = await q(db.from('institution_operations').select('*').eq('country', 'CI').eq('institution_id', institution.id).order('created_at', { ascending: false }).limit(200)) as Row[];
    // The history is the 200 latest rows; reminders are added in full so an old open one can still be closed.
    const seen = new Set(rows.map(r => r.id));
    const older = (await reminderRows(ctx, institution.id)).filter(r => !seen.has(r.id));
    return { operations: [...rows, ...older].map(toOp) };
  }
  if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const o = object(body);
  const base = { country: 'CI', institution_id: institution.id, created_by: actor.id, created_by_name: actor.name ?? '' };
  if (o.closes !== undefined) {
    // Relance faite : nouvelle ligne qui ferme la relance, sans toucher à l'ancienne.
    const closes = str(o.closes, 40);
    if (!UUID.test(closes)) fail(400, 'INVALID_INPUT', 'Relance inconnue.');
    const target = await q(db.from('institution_operations').select('subject, reference').eq('id', closes).eq('institution_id', institution.id).eq('action', 'REMINDER').maybeSingle()) as Row | null;
    if (!target) fail(404, 'NOT_FOUND', 'Relance inconnue.');
    const { data: row, error } = await db.from('institution_operations').insert({ ...base, action: 'REMINDER_DONE', subject: target.subject, reference: target.reference, note: str(o.note, 600).slice(0, 600), closes }).select('*').single();
    if (error?.code === '23505') fail(409, 'CONFLICT', 'Cette relance est déjà notée comme faite.');
    if (error) throw new Error(`institution op ${error.code}`);
    return { operation: toOp(row as Row) };
  }
  const input: OperationInput = {
    action: str(o.action, 20) as OperationInput['action'], subject: str(o.subject, 120), reference: str(o.reference, 120), note: str(o.note, 600),
    amountFcfa: o.amountFcfa === null || o.amountFcfa === undefined ? null : Number(o.amountFcfa),
    dueOn: o.dueOn === null || o.dueOn === undefined || o.dueOn === '' ? null : str(o.dueOn, 10),
  };
  const problem = operationError(input, new Date().toISOString().slice(0, 10));
  if (problem) fail(400, 'INVALID_INPUT', problem);
  const row = await q(db.from('institution_operations').insert({ ...base, action: input.action, subject: input.subject, reference: input.reference, note: input.note, amount_fcfa: input.amountFcfa, due_on: input.dueOn }).select('*').single()) as Row;
  return { operation: toOp(row) };
}
