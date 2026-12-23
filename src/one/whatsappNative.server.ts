import type { SupabaseClient } from '@supabase/supabase-js';
import type { EngineContext } from './engineContext.server';
import { fail, object } from './engineBase.server';
import { recordRoutes } from './engineRecords.server';
import { normalizeState } from './whatsappBot';
import { WA_DRAFT_KEY, readWaDraft, nativePayload, NATIVE_KINDS, type WaNativeContext } from './whatsappNative';
import { advancedBody } from './whatsappAdvanced';

export async function nativeContextFor(db: SupabaseClient<any>, userId: string): Promise<WaNativeContext> {
  const { data: members, error } = await db.from('memberships').select('business_id').eq('user_id', userId).neq('role', 'CASHIER').limit(50);
  if (error) throw new Error('Lecture des entreprises impossible.');
  const ids = (members ?? []).map(m => String(m.business_id));
  const { data: businesses, error: readError } = ids.length ? await db.from('businesses').select('id,name,country,legal_form,activity,city').in('id', ids).order('created_at') : { data: [], error: null };
  if (readError) throw new Error('Lecture des entreprises impossible.');
  const { data: changes, error: changeError } = ids.length ? await db.from('corporate_change_requests').select('business_id,answers,applied_at').in('business_id', ids).eq('change_type', 'DISSOLUTION').eq('status', 'APPLIED').order('applied_at', { ascending: false }) : { data: [], error: null };
  if (changeError) throw new Error('Lecture de la fermeture impossible.');
  return { userId, draftId: crypto.randomUUID(), businesses: (businesses ?? []).map(b => ({ id: String(b.id), name: String(b.name), country: String(b.country), legalForm: String(b.legal_form), activity: String(b.activity), city: String(b.city), closingTransfer: changes?.find(c => c.business_id === b.id)?.answers?.soleOwner === 'COMPANY' })) };
}

/** Reached only from sankofaApi, after session + second factor verification. Never called by the webhook. */
export async function waDraftRoutes(ctx: EngineContext, method: string, parts: string[], body: unknown, handle: (method: string, path: string, body: unknown) => Promise<unknown>): Promise<unknown> {
  const { db, actor, q, businessFor } = ctx;
  const contact = await q(db.from('whatsapp_contacts').select('wa_id,user_id,answers,opted_out_at').eq('user_id', actor.id).maybeSingle()) as { wa_id: string; user_id: string; answers: Record<string, string>; opted_out_at: string | null } | null;
  const draft = contact && !contact.opted_out_at ? readWaDraft(normalizeState(contact).answers) : null;
  if (method === 'GET' && parts.length === 1) {
    if (!draft || draft.userId !== actor.id || draft.phase !== 'ready') return [];
    let extras: Record<string, unknown> = {};
    if (draft.businessId) {
      const business = await businessFor(draft.businessId); if (business.country !== draft.country) return [];
      if (['dossiers', 'ledger', 'tax-profile', 'changes', 'documents', 'registration'].includes(draft.feature)) extras['documents'] = await q(db.from('documents').select('id,name,mime_type,category').eq('business_id', business.id).order('created_at', { ascending: false }).limit(100));
      if (draft.feature === 'dossiers' && draft.values['dossierAction'] !== 'NEW') extras['records'] = await q(db.from('records').select('id,title,revision,status').eq('business_id', business.id).eq('kind', 'formalizations').eq('title', String(draft.values['recordTitle'])));
      if (draft.feature === 'fne' && draft.values['fneAction'] !== 'CREATE') extras['invoices'] = await q(db.from('records').select('id,title,revision').eq('business_id', business.id).eq('kind', 'invoices').eq('title', String(draft.values['invoiceTitle'])));
      if (draft.feature === 'record-action') extras['records'] = await q(db.from('records').select('id,title,revision,status').eq('business_id', business.id).eq('kind', String(draft.values['recordKind'])).eq('title', String(draft.values['recordTitle'])));
      if (draft.feature === 'experts' && draft.values['appointmentAction'] === 'CANCEL') extras['records'] = (await handle('GET', `/v2/businesses/${business.id}/appointments`, {}) as { id: string; topic: string; status: string }[]).filter(a => a.topic === draft.values['appointmentTopic']).map(a => ({ id: a.id, title: a.topic, status: a.status }));
      extras['role'] = business.role;
    }
    return [{ ...draft, ...nativePayload(draft), ...extras }];
  }
  if (method !== 'POST' || !['confirm', 'dismiss'].includes(parts[2] ?? '') || parts.length !== 3) fail(404, 'NOT_FOUND', 'Démarche WhatsApp inconnue.');
  const confirmation = object(body);
  if (confirmation['confirmed'] !== true) fail(400, 'CONFIRMATION_REQUIRED', 'Confirme les réponses dans ton compte.');
  if (!draft || !contact || draft.id !== parts[1] || draft.userId !== actor.id || draft.phase !== 'ready') fail(409, 'WA_DRAFT_UNAVAILABLE', 'Cette saisie est absente, expirée ou déjà traitée.');
  const current = draft;
  const linked = contact;
  const clear = async () => { const answers = { ...linked.answers }; delete answers[WA_DRAFT_KEY]; await q(db.from('whatsapp_contacts').update({ answers, updated_at: new Date().toISOString() }).eq('wa_id', linked.wa_id).eq('user_id', actor.id).eq('answers', JSON.stringify(linked.answers))); };
  if (parts[2] === 'dismiss') { await clear(); return { dismissed: true }; }
  const payload = nativePayload(current);
  let result: unknown;
  if (current.feature === 'create' || current.feature === 'registered') {
    result = await handle('POST', '/v2/businesses', { ...payload.data, country: current.country, intake: { correlationId: current.id, channel: 'whatsapp', country: current.country, intent: current.feature === 'registered' ? 'ALREADY_REGISTERED' : 'NEW_ACTIVITY' } });
  } else {
    const kind = NATIVE_KINDS[current.feature];
    if (!current.businessId) fail(400, 'INVALID_INPUT', 'Entreprise ou démarche manquante.');
    const business = await businessFor(String(current.businessId));
    if (business.country !== current.country) fail(409, 'COUNTRY_MISMATCH', 'Le pays de la saisie doit être celui de ton entreprise.');
    const { executeAdvanced } = await import('./whatsappAdvanced.server');
    const advanced = await executeAdvanced(ctx, current, business, { ...confirmation, _waId: linked.wa_id }, handle);
    if (advanced) { if (advanced.keep) return advanced.result; result = advanced.result; }
    else if (current.feature === 'activity-book') result = await (await import('./activityBook.server')).activityBookRoutes(ctx, business, 'POST', ['businesses', business.id, 'activity-book'], advancedBody(current), current.id);
    else if (current.feature === 'travel' || current.feature === 'ledger') result = await recordRoutes(ctx, 'POST', ['businesses', business.id, current.feature === 'ledger' ? 'journal' : 'travel'], { ...advancedBody(current), ...(current.feature === 'ledger' ? { documentId: confirmation['documentId'] } : {}) }, business, current.id);
    else {
      if (!kind) fail(400, 'INVALID_INPUT', 'Démarche inconnue.');
      result = await recordRoutes(ctx, 'POST', ['businesses', business.id, String(kind)], current.feature === 'dossiers' ? { title: `Création · ${current.values['companyName']}`, data: { ...payload.data, legalForm: business.legalForm } } : payload, business, current.id);
    }
  }
  // Compare-and-set: never erase a newer phone entry. Stable server-owned IDs make a retry harmless.
  await clear();
  return result;
}