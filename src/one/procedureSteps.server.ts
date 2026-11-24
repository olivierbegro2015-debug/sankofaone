import { fail, text, object, now, toDoc } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { PROCEDURE_CODES, proceduresOffered, procedureInputError, procedureClosed, type ProcedureEvent } from './procedureSteps';
import { sha256Hex } from './hash';
import type { DocumentItem } from './types';

type StoredEvent = {
  id: string; seq: number; step: ProcedureEvent['step']; status: ProcedureEvent['status']; note: string; source: string;
  document_id: string | null; reference: string; issue_date: string | null; checksum: string | null;
  actor_name: string; created_at: string; previous_event_id: string | null;
};
const eventView = (r: StoredEvent): ProcedureEvent => ({ id: r.id, step: r.step, status: r.status, note: r.note, source: r.source, documentId: r.document_id, reference: r.reference, issueDate: r.issue_date, checksum: r.checksum, actorName: r.actor_name, createdAt: r.created_at, previousEventId: r.previous_event_id });

// Callers have already checked business membership or the administrator's role and country scope.
export async function readProcedureBundle(ctx: EngineContext, businessId: string, recordId: string, staff = false) {
  const record = await ctx.findRecord(businessId, 'formalizations', recordId);
  const business = await ctx.q(ctx.db.from('businesses').select('country').eq('id', businessId).single()) as { country: string };
  const enabled = proceduresOffered(business.country, record);
  if (!enabled) return { enabled, events: [], documents: [] };
  const streams = await Promise.all(PROCEDURE_CODES.map(step => ctx.q(ctx.db.from('formalization_procedure_events').select('*').eq('business_id', businessId).eq('record_id', recordId).eq('step', step).order('seq', { ascending: false }).limit(100)) as Promise<StoredEvent[]>));
  const events = streams.flat().sort((a, b) => a.seq - b.seq).map(eventView);
  const ids = [...new Set(events.flatMap(event => event.documentId ? [event.documentId] : []))];
  let documents: DocumentItem[] = [];
  if (staff || ids.length) {
    let query = ctx.db.from('documents').select('*').eq('business_id', businessId);
    query = staff ? query.neq('category', 'Formalisation') : query.in('id', ids);
    documents = (await ctx.q(query) as Parameters<typeof toDoc>[0][]).map(toDoc);
  }
  return { enabled, events, documents };
}

export async function appendProcedureEvent(ctx: EngineContext, businessId: string, recordId: string, body: unknown) {
  const record = await ctx.findRecord(businessId, 'formalizations', recordId);
  const business = await ctx.q(ctx.db.from('businesses').select('country').eq('id', businessId).single()) as { country: string };
  if (!proceduresOffered(business.country, record)) fail(409, 'PROCEDURES_UNAVAILABLE', 'Le suivi concerne une entreprise ivoirienne dont la preuve de création est enregistrée.');
  const input = object(body);
  const step = text(input.step, 'Démarche', 10);
  if (!PROCEDURE_CODES.some(code => code === step)) fail(400, 'INVALID_INPUT', 'Démarche inconnue.');
  const previous = await ctx.q(ctx.db.from('formalization_procedure_events').select('*').eq('business_id', businessId).eq('record_id', recordId).eq('step', step).order('seq', { ascending: false }).limit(1).maybeSingle()) as StoredEvent | null;
  if (procedureClosed(previous ? eventView(previous) : undefined)) fail(409, 'PROCEDURE_CLOSED', 'Cette démarche a déjà fait l’objet d’une décision conservée.');
  if ((input.previousEventId ?? null) !== (previous?.id ?? null)) fail(409, 'CONCURRENT_UPDATE', 'Cette démarche a changé. Recharge le suivi.');
  const needsEvidence = input.status === 'PROOF_RECEIVED' || input.status === 'VERIFIED';
  const documentId = needsEvidence ? text(input.documentId, 'Pièce source', 40) : null;
  const doc = documentId ? await ctx.q(ctx.db.from('documents').select('*').eq('id', documentId).eq('business_id', businessId).maybeSingle()) as { id: string; category: string; storage_path: string; checksum: string } | null : null;
  const error = procedureInputError(input, Boolean(doc && doc.category !== 'Formalisation'), now().slice(0, 10));
  if (error) fail(409, 'INVALID_EVIDENCE', error);
  if (doc) {
    const download = await ctx.db.storage.from('documents').download(doc.storage_path);
    if (download.error || !download.data || await sha256Hex(new Uint8Array(await download.data.arrayBuffer())) !== doc.checksum) fail(409, 'INVALID_EVIDENCE', 'L’intégrité de la pièce source ne peut pas être confirmée.');
  }
  const saved = await ctx.q(ctx.db.from('formalization_procedure_events').insert({
    business_id: businessId, record_id: recordId, step, status: input.status,
    note: text(input.note, 'Compte rendu', 2000), source: text(input.source ?? '', 'Source', 1000, false),
    document_id: documentId, checksum: doc?.checksum ?? null,
    reference: input.status === 'VERIFIED' ? text(input.reference, 'Référence', 160) : '',
    issue_date: input.status === 'VERIFIED' ? text(input.issueDate, 'Date de la pièce', 10) : null,
    authenticity_confirmed: input.status === 'VERIFIED' && input.authenticityConfirmed === true,
    actor_id: ctx.actor.id, actor_name: ctx.actor.name.slice(0, 200) || ctx.actor.id,
    previous_event_id: previous?.id ?? null,
  }).select('*').single()) as StoredEvent;
  // Database triggers append both the certain document link and serialized audit trace in this transaction.
  return eventView(saved);
}