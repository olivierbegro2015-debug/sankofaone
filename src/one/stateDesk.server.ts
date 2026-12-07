// Espace des agents de l'État : lecture et actions limitées à l'administration de l'agent et à son pays.
// SANKOFA ONE transmet ; seuls les validateurs de l'administration valident et délivrent.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { WaAlert } from './notify.server';
import {
  ACTION_TO, FILING_LABEL, MAX_NOTE, MAX_OFFICIAL_FILE, OPEN_FILING_STATUSES, agentError, availableActions, filingActionError, filingReference, filingSummary, isFilingAction,
  type DeskRole, type FilingStatus,
} from './stateDesk';

type Row = any;
export type DeskCtx = {
  db: SupabaseClient<any>;
  actor: { id: string; name: string; email: string };
  q: <T>(p: PromiseLike<{ data: T; error: any }>) => Promise<T>;
  fail: (status: number, code: string, message: string) => never;
  audit: (businessId: string, action: string, targetId: string) => Promise<void>;
  notifyOwners: (businessId: string, title: string, body: string, alert?: WaAlert) => Promise<void>;
  funnelEvent: (businessId: string, event: string) => Promise<void>;
  sha: (input: string | Uint8Array) => Promise<string>;
};
export type Desk = { administrationId: string; organization: string; country: string; role: 'AGENT' | 'VALIDATOR'; manager: boolean; name: string };

const now = () => new Date().toISOString();
const UUID = /^[0-9a-f-]{36}$/i;
const b64decode = (s: string) => { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
const b64encode = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

/** Une administration n'ouvre son espace qu'avec un accès actif et une convention contresignée par Legalis Africa. */
export async function activeAdministration(ctx: DeskCtx, applicationRow: Row | null): Promise<boolean> {
  if (!applicationRow || applicationRow.profession !== 'administration' || applicationRow.status !== 'APPROVED') return false;
  const signed = await ctx.q(ctx.db.from('partner_contracts').select('id').eq('user_id', applicationRow.user_id).eq('kind', 'COUNTERSIGNED').limit(1)) as Row[];
  return signed.length > 0;
}

/** Qui est l'acteur dans l'espace : responsable (compte de l'administration), agent ou validateur ajouté par lui. */
export async function deskFor(ctx: DeskCtx): Promise<{ desk: Desk | null; reason: 'NONE' | 'CONVENTION' | null }> {
  const { db, q, actor } = ctx;
  const own = await q(db.from('partner_applications').select('id, user_id, profession, status, organization, country').eq('user_id', actor.id).maybeSingle()) as Row | null;
  if (own?.profession === 'administration') {
    if (!(await activeAdministration(ctx, own))) return { desk: null, reason: 'CONVENTION' };
    return { desk: { administrationId: own.id, organization: own.organization, country: own.country, role: 'VALIDATOR', manager: true, name: actor.name }, reason: null };
  }
  const agent = await q(db.from('state_agents').select('administration_id, role, name').eq('user_id', actor.id).eq('active', true).maybeSingle()) as Row | null;
  if (!agent) return { desk: null, reason: 'NONE' };
  const app = await q(db.from('partner_applications').select('id, user_id, profession, status, organization, country').eq('id', agent.administration_id).maybeSingle()) as Row | null;
  if (!(await activeAdministration(ctx, app))) return { desk: null, reason: 'CONVENTION' };
  return { desk: { administrationId: app.id, organization: app.organization, country: app.country, role: agent.role, manager: false, name: agent.name || actor.name }, reason: null };
}

const toListItem = (r: Row) => ({
  id: r.id, reference: filingReference(r.id), status: r.status as FilingStatus, statusLabel: FILING_LABEL[r.status as FilingStatus],
  businessName: r.businesses?.name ?? '', legalForm: r.businesses?.legal_form ?? '', city: r.businesses?.city ?? '',
  transmittedAt: r.transmitted_at, assignedName: r.assigned_name, proposedName: r.proposed_name, decidedAt: r.decided_at, updatedAt: r.updated_at,
});

async function event(ctx: DeskCtx, filingId: string, role: DeskRole, action: string, from: string | null, to: string | null, note: string | null) {
  await ctx.q(ctx.db.from('state_filing_events').insert({ filing_id: filingId, actor_id: ctx.actor.id, actor_name: ctx.actor.name, actor_role: role, action, from_status: from, to_status: to, note }));
}

/** Pièces et documents produits rattachés au dossier par un lien enregistré (jamais tout le coffre de l'entreprise). */
export async function dossierDocumentIds(ctx: DeskCtx, recordId: string): Promise<string[]> {
  const rows = await ctx.q(ctx.db.from('record_documents').select('document_id, role').eq('record_id', recordId).in('role', ['GENERATED', 'CLIENT_PIECE'])) as Row[];
  return [...new Set(rows.map(r => String(r.document_id)))];
}

/** Routes /v2/state/* pour les membres d'une administration. */
export async function stateDeskApi(ctx: DeskCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const { desk, reason } = await deskFor(ctx);
  if (parts[1] === 'me' && method === 'GET') return { desk, reason };
  if (!desk) fail(403, 'FORBIDDEN', reason === 'CONVENTION' ? 'L’espace de l’administration s’ouvre quand la convention est signée par les deux parties.' : 'Espace réservé aux agents d’une administration partenaire.');

  if (parts[1] === 'agents') {
    if (!desk.manager) fail(403, 'FORBIDDEN', 'Seul le responsable de l’administration gère les agents.');
    if (method === 'GET' && !parts[2]) {
      const rows = await q(db.from('state_agents').select('id, name, email, role, active, created_at, deactivated_at').eq('administration_id', desk.administrationId).order('created_at', { ascending: false }).limit(200)) as Row[];
      return rows.map(r => ({ id: r.id, name: r.name, email: r.email, role: r.role, active: r.active, createdAt: r.created_at, deactivatedAt: r.deactivated_at }));
    }
    if (method === 'POST' && !parts[2]) {
      const err = agentError(body ?? {});
      if (err) fail(400, 'INVALID_INPUT', err);
      const email = String(body.email).trim().toLowerCase();
      const { confirmedProfileByEmail } = await import('./profileLookup.server');
      const profile = await confirmedProfileByEmail(db as never, email) as Row | null; // adresse confirmée du compte, jamais la seule ligne profil
      if (!profile) fail(404, 'NOT_FOUND', 'Aucun compte SANKOFA ONE avec cette adresse confirmée. La personne doit d’abord s’inscrire et confirmer son e-mail.');
      if (profile.id === actor.id) fail(409, 'INVALID_STATE', 'Tu es déjà le responsable de cet espace.');
      const other = await q(db.from('partner_applications').select('id').eq('user_id', profile.id).maybeSingle()) as Row | null;
      if (other) fail(409, 'INVALID_STATE', 'Ce compte est déjà un compte partenaire : utilise un compte personnel pour l’agent.');
      const taken = await q(db.from('state_agents').select('id').eq('user_id', profile.id).eq('active', true).maybeSingle()) as Row | null;
      if (taken) fail(409, 'INVALID_STATE', 'Cette personne est déjà agent d’une administration.');
      const row = await q(db.from('state_agents').insert({ administration_id: desk.administrationId, user_id: profile.id, name: profile.name || email.split('@')[0], email: profile.email || email, role: body.role, added_by: actor.id }).select('id, name, email, role, active, created_at').single()) as Row;
      return { id: row.id, name: row.name, email: row.email, role: row.role, active: row.active, createdAt: row.created_at, deactivatedAt: null };
    }
    if (method === 'POST' && parts[2] && parts[3] === 'deactivate') {
      const rows = await q(db.from('state_agents').update({ active: false, deactivated_at: now() }).eq('id', parts[2]).eq('administration_id', desk.administrationId).eq('active', true).select('id')) as Row[];
      if (!rows.length) fail(404, 'NOT_FOUND', 'Agent introuvable ou déjà retiré.');
      return { ok: true };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }

  if (parts[1] !== 'filings') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const scoped = () => db.from('state_filings').select('*, businesses(name, legal_form, city, activity, country)').eq('administration_id', desk.administrationId).eq('country', desk.country);
  if (method === 'GET' && !parts[2]) {
    const rows = await q(scoped().order('updated_at', { ascending: false }).limit(300)) as Row[];
    return { desk, items: rows.map(toListItem) };
  }
  const filingId = String(parts[2] ?? '');
  if (!UUID.test(filingId)) fail(400, 'INVALID_INPUT', 'Dossier invalide.');
  const filing = await q(scoped().eq('id', filingId).maybeSingle()) as Row | null;
  if (!filing) fail(404, 'NOT_FOUND', 'Dossier introuvable dans ton administration.');
  const docIds = [...(filing.document_ids ?? []), ...(filing.official_document_id ? [filing.official_document_id] : [])].map(String);

  if (method === 'GET' && !parts[3]) {
    const [record, docs, events] = await Promise.all([
      q(db.from('records').select('id, title, status, data').eq('id', filing.record_id).eq('business_id', filing.business_id).maybeSingle()) as Promise<Row | null>,
      docIds.length ? q(db.from('documents').select('id, name, category, mime_type, size, created_at').eq('business_id', filing.business_id).in('id', docIds)) as Promise<Row[]> : Promise.resolve([]),
      q(db.from('state_filing_events').select('actor_name, actor_role, action, from_status, to_status, note, created_at').eq('filing_id', filing.id).order('created_at', { ascending: true }).limit(200)) as Promise<Row[]>,
    ]);
    return {
      ...toListItem(filing), activity: filing.businesses?.activity ?? '', title: record?.title ?? '',
      summary: filingSummary(record?.data ?? {}), proposalNote: filing.proposal_note, infoRequest: filing.info_request, decisionNote: filing.decision_note,
      decidedName: filing.decided_name, officialReference: filing.official_reference, officialDate: filing.official_date, officialDocumentId: filing.official_document_id,
      documents: (docs as Row[]).map(d => ({ id: d.id, name: d.name, category: d.category, mimeType: d.mime_type, size: d.size, createdAt: d.created_at, official: d.id === filing.official_document_id })),
      events: (events as Row[]).map(e => ({ actorName: e.actor_name, actorRole: e.actor_role, action: e.action, from: e.from_status, to: e.to_status, note: e.note, at: e.created_at })),
      actions: availableActions(desk.role, filing.status, actor.id, filing.proposed_by),
      revision: filing.revision,
    };
  }

  if (method === 'GET' && parts[3] === 'documents' && parts[4]) {
    const docId = String(parts[4]);
    if (!docIds.includes(docId)) fail(404, 'NOT_FOUND', 'Ce document ne fait pas partie du dossier transmis.');
    const row = await q(db.from('documents').select('*').eq('id', docId).eq('business_id', filing.business_id).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Document introuvable.');
    const dl = await db.storage.from('documents').download(row.storage_path);
    if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    if ((await ctx.sha(bytes)) !== row.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
    await ctx.audit(filing.business_id, 'DOCUMENT_VIEWED_BY_ADMINISTRATION', row.id);
    return { name: row.name, mimeType: row.mime_type, contentBase64: b64encode(bytes) };
  }

  if (method === 'POST' && parts[3] === 'action') {
    const action = body?.action;
    if (!isFilingAction(action) || action === 'RESUBMIT') fail(400, 'INVALID_INPUT', 'Action inconnue.');
    if (typeof body.revision === 'number' && body.revision !== filing.revision) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, MAX_NOTE + 1) : '';
    const reference = typeof body.reference === 'string' ? body.reference.trim() : '';
    const date = typeof body.date === 'string' ? body.date : '';
    const b64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';
    const err = filingActionError({ action, role: desk.role, status: filing.status, actorId: actor.id, proposedBy: filing.proposed_by, note, reference, date, hasPdf: Boolean(b64), confirmed: body.confirmed === true, today: now().slice(0, 10) });
    if (err) fail(409, 'INVALID_STATE', err);
    // An official never decides on a company they belong to (no self-registration).
    if (action === 'VALIDATE' || action === 'REJECT' || action === 'PROPOSE') {
      const own = await q(db.from('memberships').select('user_id').eq('business_id', filing.business_id).eq('user_id', actor.id).limit(1)) as Row[];
      if (own.length) fail(403, 'CONFLICT_OF_INTEREST', 'Tu ne peux pas traiter le dossier d’une entreprise dont tu es membre.');
    }
    const to = ACTION_TO[action];
    let patch: Row = { status: to };
    if (action === 'TAKE') patch = { ...patch, assigned_to: actor.id, assigned_name: actor.name };
    if (action === 'REQUEST_INFO') patch = { ...patch, info_request: note };
    if (action === 'PROPOSE') patch = { ...patch, proposed_by: actor.id, proposed_name: actor.name, proposal_note: note, ...(filing.assigned_to ? {} : { assigned_to: actor.id, assigned_name: actor.name }) };
    if (action === 'REJECT') patch = { ...patch, decision_note: note, decided_by: actor.id, decided_name: actor.name, decided_at: now() };

    const record = await q(db.from('records').select('*').eq('id', filing.record_id).eq('business_id', filing.business_id).maybeSingle()) as Row | null;
    if (!record) fail(404, 'NOT_FOUND', 'Dossier de création introuvable.');
    if ((action === 'VALIDATE' || action === 'REJECT') && record.status !== 'DEPOSIT_REPORTED') fail(409, 'INVALID_STATE', 'Le dossier de création n’est plus en attente de l’administration.');

    if (action === 'VALIDATE') {
      if (b64.length > Math.ceil(MAX_OFFICIAL_FILE / 3) * 4 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail(400, 'INVALID_FILE', 'Document invalide ou supérieur à 5 Mo.');
      const content = b64decode(b64);
      if (!content.length || content.length > MAX_OFFICIAL_FILE || ![37, 80, 68, 70, 45].every((v, i) => content[i] === v)) fail(400, 'INVALID_FILE', 'Le document officiel doit être un PDF.');
      const checksum = await ctx.sha(content);
      const dup = await q(db.from('documents').select('id').eq('checksum', checksum).limit(1)) as Row[];
      if (dup.length) fail(409, 'INVALID_FILE', 'Ce fichier est déjà enregistré ailleurs : joins le document délivré pour ce dossier.');
      const ref = reference.slice(0, 80);
      const name = `Document officiel ${desk.organization} - ${ref}.pdf`.replace(/[\r\n\x00-\x1f/\\]/g, ' ').slice(0, 180);
      const id = crypto.randomUUID();
      const storagePath = `${filing.business_id}/${id}`;
      const up = await db.storage.from('documents').upload(storagePath, content, { contentType: 'application/pdf', upsert: false });
      if (up.error) fail(500, 'INTERNAL_ERROR', 'Le document n’a pas pu être enregistré.');
      await q(db.from('documents').insert({ id, business_id: filing.business_id, name, category: 'Officiels', mime_type: 'application/pdf', size: content.length, checksum, version: 1, storage_path: storagePath }));
      await ctx.audit(filing.business_id, 'DOCUMENT_STORED', id);
      // Preuve délivrée par l'administration elle-même : pas de lecture automatique ni de revérification Sankofa.
      const recPatch = { officialReference: ref, officialDate: date, officialDocumentId: id, officialRecordedBy: `${actor.name} · ${desk.organization}`, officialRecordedAt: now(), officialChecksum: checksum,
        officialVerificationNote: `Validé et délivré par ${desk.organization} sur le guichet numérique (dossier ${filingReference(filing.id)}).`, officialIssuedBy: 'ADMINISTRATION', officialAuthority: desk.organization, stateFilingId: filing.id };
      const updated = await q(db.from('records').update({ status: 'OFFICIAL_PROOF_RECORDED', data: { ...record.data, ...recPatch }, updated_at: now() }).eq('id', record.id).eq('status', 'DEPOSIT_REPORTED').eq('revision', record.revision).select('id')) as Row[];
      if (!updated.length) fail(409, 'CONCURRENT_UPDATE', 'Le dossier de création a changé. Actualise avant de réessayer.');
      patch = { ...patch, decided_by: actor.id, decided_name: actor.name, decided_at: now(), decision_note: note || null, official_reference: ref, official_date: date, official_document_id: id };
    }
    if (action === 'REJECT') {
      // Le refus renvoie le dossier à l'entrepreneur, qui le corrige ; un nouveau dépôt crée un nouveau dossier au guichet.
      const updated = await q(db.from('records').update({ status: 'DRAFT', data: { ...record.data, reviewNote: `${desk.organization} : ${note}`, reviewedBy: `${actor.name} · ${desk.organization}`, reviewedAt: now(), reviewType: 'ADMINISTRATION', stateRejectionNote: note, stateRejectedBy: desk.organization, stateRejectedAt: now() }, updated_at: now() }).eq('id', record.id).eq('status', 'DEPOSIT_REPORTED').eq('revision', record.revision).select('id')) as Row[];
      if (!updated.length) fail(409, 'CONCURRENT_UPDATE', 'Le dossier de création a changé. Actualise avant de réessayer.');
    }
    const rows = await q(db.from('state_filings').update(patch).eq('id', filing.id).eq('status', filing.status).eq('revision', filing.revision).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await event(ctx, filing.id, desk.role, action, filing.status, to, note || (action === 'VALIDATE' ? reference : null));
    await ctx.audit(filing.business_id, `STATE_FILING_${action}`, filing.id);
    const org = desk.organization;
    if (action === 'REQUEST_INFO') await ctx.notifyOwners(filing.business_id, `${org} demande un complément`, `${note} Ajoute la pièce dans ton dossier ; l’équipe SANKOFA ONE le renvoie ensuite.`);
    if (action === 'VALIDATE') {
      await ctx.audit(filing.business_id, 'FORMALIZATION_OFFICIAL_PROOF_RECORDED', record.id);
      await ctx.funnelEvent(filing.business_id, 'official_proof_verified');
      await ctx.notifyOwners(filing.business_id, 'Ton entreprise est enregistrée', `${org} a validé ton dossier et délivré le document officiel n° ${reference}. Il est dans tes documents.`, { type: 'official_proof', params: [record.title], key: `${record.id}:proof` });
    }
    if (action === 'REJECT') await ctx.notifyOwners(filing.business_id, `${org} a refusé ton dossier`, `${note} Corrige ton dossier puis renvoie-le.`);
    return { ok: true, status: to };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Administrations actives (convention contresignée) d'un pays, pour la transmission par l'équipe. */
export async function activeDesks(ctx: DeskCtx, country?: string): Promise<{ id: string; organization: string; country: string }[]> {
  let query = ctx.db.from('partner_applications').select('id, user_id, profession, status, organization, country').eq('profession', 'administration').eq('status', 'APPROVED');
  if (country) query = query.eq('country', country);
  const apps = await ctx.q(query) as Row[];
  if (!apps.length) return [];
  const signed = new Set((await ctx.q(ctx.db.from('partner_contracts').select('user_id').eq('kind', 'COUNTERSIGNED').in('user_id', apps.map(a => a.user_id))) as Row[]).map(r => String(r.user_id)));
  return apps.filter(a => signed.has(String(a.user_id))).map(a => ({ id: a.id, organization: a.organization, country: a.country }));
}

/** Équipe Sankofa : transmettre un dossier validé en interne, renvoyer un dossier complété, suivre (lecture seule). */
export async function staffStateDesk(ctx: DeskCtx, method: string, parts: string[], body: Row, assertScope: (businessId: string) => Promise<void>, scope: { global: boolean; countries: string[] }): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (parts[2] === 'desks' && method === 'GET') {
    const country = typeof parts[3] === 'string' && /^[A-Z]{2}$/.test(parts[3]) ? parts[3] : undefined;
    if (country && !scope.global && !scope.countries.includes(country)) fail(403, 'FORBIDDEN', 'Ce pays ne fait pas partie de ton périmètre.');
    const desks = await activeDesks(ctx, country);
    return desks.filter(d => scope.global || scope.countries.includes(d.country));
  }
  if (parts[2] === 'filings' && method === 'GET') {
    let query = db.from('state_filings').select('*, businesses(name, legal_form, city, country), partner_applications(organization)').order('updated_at', { ascending: false }).limit(200);
    if (parts[3] === 'record' && parts[4]) query = query.eq('record_id', String(parts[4]));
    if (!scope.global) query = query.in('country', scope.countries.length ? scope.countries : ['--']);
    const rows = await q(query) as Row[];
    return rows.map(r => ({ ...toListItem(r), country: r.country, organization: r.partner_applications?.organization ?? '', businessId: r.business_id, recordId: r.record_id, infoRequest: r.info_request, decisionNote: r.decision_note, officialReference: r.official_reference }));
  }
  if (parts[2] === 'transmit' && method === 'POST') {
    const businessId = String(body?.businessId ?? ''), recordId = String(body?.id ?? '');
    if (!UUID.test(businessId) || !UUID.test(recordId)) fail(400, 'INVALID_INPUT', 'Dossier invalide.');
    await assertScope(businessId);
    const record = await q(db.from('records').select('*').eq('id', recordId).eq('business_id', businessId).eq('kind', 'formalizations').maybeSingle()) as Row | null;
    if (!record) fail(404, 'NOT_FOUND', 'Dossier introuvable.');
    if (record.status !== 'APPROVED') fail(409, 'INVALID_STATUS', 'Seul un dossier validé en interne peut être transmis à l’administration.');
    if (record.data?.mandate !== true || record.data?.transmissionConsent !== true) fail(409, 'CONSENT_REQUIRED', 'Le client n’a pas donné son accord pour transmettre le dossier à l’administration.');
    const biz = await q(db.from('businesses').select('id, country, name').eq('id', businessId).single()) as Row;
    const desks = await activeDesks(ctx, biz.country);
    if (!desks.length) fail(409, 'NO_STATE_DESK', 'Aucune administration de ce pays n’a encore signé de convention.');
    const desk = body?.administrationId ? desks.find(d => d.id === body.administrationId) : desks.length === 1 ? desks[0] : null;
    if (!desk) fail(409, 'CHOOSE_DESK', 'Plusieurs administrations sont actives : choisis celle qui reçoit le dossier.');
    const open = await q(db.from('state_filings').select('id').eq('record_id', record.id).in('status', [...OPEN_FILING_STATUSES]).limit(1)) as Row[];
    if (open.length) fail(409, 'ALREADY_SENT', 'Ce dossier est déjà au guichet de l’administration.');
    const documentIds = await dossierDocumentIds(ctx, record.id);
    if (!documentIds.length) fail(409, 'INCOMPLETE_RECORD', 'Aucune pièce rattachée à ce dossier.');
    const id = crypto.randomUUID();
    const reference = filingReference(id);
    const depositPatch = { depositReference: reference, depositDate: now().slice(0, 10), depositAuthority: `${desk.organization} (guichet numérique)`, depositRecordedBy: actor.name, depositRecordedAt: now(),
      depositNote: 'Transmis au guichet numérique de l’administration. Elle seule valide et délivre les documents officiels.', stateFilingId: id };
    const moved = await q(db.from('records').update({ status: 'DEPOSIT_REPORTED', data: { ...record.data, ...depositPatch }, updated_at: now() }).eq('id', record.id).eq('status', 'APPROVED').eq('revision', record.revision).select('id')) as Row[];
    if (!moved.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    const ins = await db.from('state_filings').insert({ id, administration_id: desk.id, business_id: businessId, record_id: record.id, country: biz.country, document_ids: documentIds, transmitted_by: actor.id, transmitted_name: actor.name });
    if (ins.error) {
      // Retour à l'état précédent si le dossier n'a pas pu être créé au guichet.
      const back = await db.from('records').update({ status: 'APPROVED', data: record.data, updated_at: now() }).eq('id', record.id).eq('status', 'DEPOSIT_REPORTED');
      if (back.error) console.error('state desk rollback failed', record.id, back.error.code);
      fail(500, 'INTERNAL_ERROR', 'La transmission a échoué. Rien n’a été envoyé.');
    }
    await event(ctx, id, 'STAFF', 'TRANSMIT', null, 'RECEIVED', `${documentIds.length} pièce(s)`);
    await ctx.audit(businessId, 'FORMALIZATION_DEPOSIT_REPORTED', record.id);
    await ctx.audit(businessId, 'STATE_FILING_TRANSMITTED', id);
    await ctx.notifyOwners(businessId, 'Dossier envoyé à l’administration', `${desk.organization} a reçu ton dossier (${reference}). Elle seule le valide et délivre tes documents.`, { type: 'dossier_deposited', params: [reference], key: `${record.id}:${reference}` });
    return { id, reference, organization: desk.organization, documents: documentIds.length };
  }
  if (parts[2] === 'filings' && parts[3] && parts[4] === 'resubmit' && method === 'POST') {
    const filing = await q(db.from('state_filings').select('*').eq('id', String(parts[3])).maybeSingle()) as Row | null;
    if (!filing) fail(404, 'NOT_FOUND', 'Dossier introuvable.');
    await assertScope(filing.business_id);
    const note = typeof body?.note === 'string' ? body.note.trim() : '';
    const err = filingActionError({ action: 'RESUBMIT', role: 'STAFF', status: filing.status, actorId: actor.id, proposedBy: null, note, today: now().slice(0, 10) });
    if (err) fail(409, 'INVALID_STATE', err);
    if (note.length > MAX_NOTE) fail(400, 'INVALID_INPUT', 'Note trop longue.');
    const documentIds = await dossierDocumentIds(ctx, filing.record_id);
    const to = filing.assigned_to ? 'IN_PROGRESS' : 'RECEIVED';
    const rows = await q(db.from('state_filings').update({ status: to, document_ids: documentIds }).eq('id', filing.id).eq('status', 'NEEDS_INFO').eq('revision', filing.revision).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await event(ctx, filing.id, 'STAFF', 'RESUBMIT', 'NEEDS_INFO', to, note || `${documentIds.length} pièce(s)`);
    await ctx.audit(filing.business_id, 'STATE_FILING_RESUBMITTED', filing.id);
    return { ok: true, status: to };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
