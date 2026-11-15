// @ts-nocheck -- same loose row typing as engine.server.ts, whose helpers it receives.
// Guichet numérique des agences : l'agent prépare et suit tout pour l'entrepreneur, qui signe sur papier au guichet.
// Each agent reaches only the dossiers it holds; the agency head sees every dossier of the agency and manages access.
import type { DeskCtx } from './stateDesk.server';
import { AGENCY_PROFESSIONS } from './partnerProfessions';
import {
  DESK_FEE, DESK_HANDOVER_DAYS, DESK_MAX_HANDOVER_ATTEMPTS, deskEntrepreneurError, deskReceiptError, deskStage, sameIdNumber, type DeskRole,
} from './agencyDesk';

type Row = any;
export type AgencyDesk = { applicationId: string; organization: string; country: string; profession: string; role: DeskRole; headUserId: string; name: string };

const now = () => new Date().toISOString();
const UUID = /^[0-9a-f-]{36}$/i;
const newToken = () => { const bytes = crypto.getRandomValues(new Uint8Array(32)); let bin = ''; for (const x of bytes) bin += String.fromCharCode(x); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Desk of the actor: head of an approved agency, or an active agent added by that head. */
export async function agencyDeskFor(ctx: DeskCtx): Promise<AgencyDesk | null> {
  const { db, q, actor } = ctx;
  const own = await q(db.from('partner_applications').select('id, user_id, profession, status, organization, country').eq('user_id', actor.id).maybeSingle()) as Row | null;
  if (own?.status === 'APPROVED' && AGENCY_PROFESSIONS.includes(own.profession)) {
    return { applicationId: own.id, organization: own.organization, country: own.country, profession: own.profession, role: 'HEAD', headUserId: own.user_id, name: actor.name };
  }
  const agent = await q(db.from('desk_agents').select('application_id, name').eq('user_id', actor.id).eq('active', true).maybeSingle()) as Row | null;
  if (!agent) return null;
  const app = await q(db.from('partner_applications').select('id, user_id, profession, status, organization, country').eq('id', agent.application_id).maybeSingle()) as Row | null;
  if (!app || app.status !== 'APPROVED' || !AGENCY_PROFESSIONS.includes(app.profession)) return null;
  return { applicationId: app.id, organization: app.organization, country: app.country, profession: app.profession, role: 'AGENT', headUserId: app.user_id, name: agent.name || actor.name };
}

/** Companies a desk account may work on: the desk dossiers it holds that are not yet handed over. */
export async function deskBusinessIds(ctx: DeskCtx): Promise<Set<string>> {
  const rows = await ctx.q(ctx.db.from('desk_dossiers').select('business_id').eq('agent_user_id', ctx.actor.id).is('claimed_at', null).limit(5000)) as Row[];
  return new Set(rows.map(r => String(r.business_id)));
}

async function latestFormalizations(ctx: DeskCtx, businessIds: string[]): Promise<Map<string, Row>> {
  const out = new Map<string, Row>();
  if (!businessIds.length) return out;
  const rows = await ctx.q(ctx.db.from('records').select('id, business_id, status, data, updated_at').eq('kind', 'formalizations').in('business_id', businessIds).order('updated_at', { ascending: false })) as Row[];
  for (const r of rows) if (!out.has(r.business_id)) out.set(r.business_id, r);
  return out;
}

function shape(r: Row, record: Row | undefined, agentNames: Map<string, string>, viewer: string) {
  const status = record?.status ?? null;
  return {
    id: r.id, businessId: r.business_id, businessName: r.businesses?.name ?? '', legalForm: r.businesses?.legal_form ?? '', city: r.businesses?.city ?? '', activity: r.businesses?.activity ?? '',
    firstName: r.first_name, lastName: r.last_name, phone: r.phone,
    agentName: agentNames.get(r.agent_user_id) ?? '', mine: r.agent_user_id === viewer,
    recordId: record?.id ?? null, recordStatus: status,
    stage: deskStage({ paid: Boolean(r.paid_at), signedScan: Boolean(r.signed_scan_document_id), claimed: Boolean(r.claimed_at) }, status),
    paidAmount: r.paid_amount, paidAt: r.paid_at, receiptReference: r.receipt_reference,
    signedScanDocumentId: r.signed_scan_document_id, signedScanAt: r.signed_scan_recorded_at,
    handoverExpiresAt: r.claimed_at ? null : r.handover_expires_at, claimedAt: r.claimed_at, createdAt: r.created_at,
  };
}

async function agentNamesFor(ctx: DeskCtx, desk: AgencyDesk): Promise<Map<string, string>> {
  const [agents, head] = await Promise.all([
    ctx.q(ctx.db.from('desk_agents').select('user_id, name').eq('application_id', desk.applicationId).limit(500)) as Promise<Row[]>,
    ctx.q(ctx.db.from('profiles').select('id, name').eq('id', desk.headUserId).maybeSingle()) as Promise<Row | null>,
  ]);
  const m = new Map<string, string>(agents.map(a => [String(a.user_id), String(a.name)]));
  m.set(desk.headUserId, head?.name ? `${head.name} (responsable)` : 'Responsable');
  return m;
}

/** Routes /v2/desk/* for the head and agents of a formalization agency. */
export async function agencyDeskApi(ctx: DeskCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, fail, actor, audit } = ctx;
  const desk = await agencyDeskFor(ctx);
  if (parts[1] === 'me' && method === 'GET') return { desk, fee: DESK_FEE };
  if (!desk) fail(403, 'FORBIDDEN', 'Espace réservé aux agents d’une agence partenaire du guichet numérique.');

  if (parts[1] === 'agents') {
    if (desk.role !== 'HEAD') fail(403, 'FORBIDDEN', 'Seul le responsable du guichet gère les accès des agents.');
    if (method === 'GET' && !parts[2]) {
      const rows = await q(db.from('desk_agents').select('id, name, email, active, created_at, deactivated_at').eq('application_id', desk.applicationId).order('created_at', { ascending: false }).limit(200)) as Row[];
      return rows.map(r => ({ id: r.id, name: r.name, email: r.email, active: r.active, createdAt: r.created_at, deactivatedAt: r.deactivated_at }));
    }
    if (method === 'POST' && !parts[2]) {
      const email = str(body.email).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) fail(400, 'INVALID_INPUT', 'Adresse e-mail invalide.');
      const profile = await q(db.from('profiles').select('id, name, email').ilike('email', email).limit(1).maybeSingle()) as Row | null;
      if (!profile) fail(404, 'NOT_FOUND', 'Aucun compte Sankofa One avec cette adresse. L’agent doit d’abord s’inscrire.');
      if (profile.id === actor.id) fail(409, 'INVALID_STATE', 'Tu es déjà le responsable de ce guichet.');
      const [other, taken, state, owned, admin] = await Promise.all([
        q(db.from('partner_applications').select('id').eq('user_id', profile.id).maybeSingle()),
        q(db.from('desk_agents').select('id').eq('user_id', profile.id).eq('active', true).maybeSingle()),
        q(db.from('state_agents').select('id').eq('user_id', profile.id).eq('active', true).maybeSingle()),
        q(db.from('memberships').select('business_id').eq('user_id', profile.id).limit(1)),
        db.rpc('has_role', { _user_id: profile.id, _role: 'admin' }),
      ]) as Row[];
      if (other) fail(409, 'INVALID_STATE', 'Ce compte est déjà un compte partenaire : utilise un compte réservé au guichet.');
      if (taken) fail(409, 'INVALID_STATE', 'Cette personne est déjà agent d’un guichet.');
      if (state) fail(409, 'INVALID_STATE', 'Cette personne est agent d’une administration.');
      if (admin?.data) fail(409, 'INVALID_STATE', 'Un compte de l’équipe Legalis Africa ne peut pas être agent d’un guichet.');
      // A desk account only sees the desk: never lock a person out of their own companies.
      if ((owned as Row[]).length) fail(409, 'INVALID_STATE', 'Ce compte a déjà ses propres entreprises : crée un compte réservé au guichet pour cet agent.');
      const row = await q(db.from('desk_agents').insert({ application_id: desk.applicationId, user_id: profile.id, name: profile.name || email.split('@')[0], email: profile.email || email, added_by: actor.id }).select('id, name, email, active, created_at').single()) as Row;
      return { id: row.id, name: row.name, email: row.email, active: row.active, createdAt: row.created_at, deactivatedAt: null };
    }
    if (method === 'POST' && parts[2] && parts[3] === 'deactivate') {
      if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Agent invalide.');
      const rows = await q(db.from('desk_agents').update({ active: false, deactivated_at: now() }).eq('id', parts[2]).eq('application_id', desk.applicationId).eq('active', true).select('id, user_id')) as Row[];
      if (!rows.length) fail(404, 'NOT_FOUND', 'Agent introuvable ou accès déjà retiré.');
      // Their open dossiers come back to the head, so no entrepreneur is left without follow-up.
      const agentId = rows[0].user_id;
      const open = await q(db.from('desk_dossiers').select('id, business_id').eq('application_id', desk.applicationId).eq('agent_user_id', agentId).is('claimed_at', null)) as Row[];
      for (const d of open) {
        await q(db.from('memberships').upsert({ user_id: desk.headUserId, business_id: d.business_id, role: 'OWNER' }, { onConflict: 'user_id,business_id' }));
        await q(db.from('memberships').delete().eq('user_id', agentId).eq('business_id', d.business_id));
        await q(db.from('desk_dossiers').update({ agent_user_id: desk.headUserId }).eq('id', d.id));
        await audit(d.business_id, 'DESK_DOSSIER_REASSIGNED', d.id);
      }
      return { ok: true, reassigned: open.length };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }

  if (parts[1] !== 'dossiers') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const scoped = () => {
    const s = db.from('desk_dossiers').select('*, businesses(name, legal_form, city, activity, country)').eq('application_id', desk.applicationId);
    return desk.role === 'HEAD' ? s : s.eq('agent_user_id', actor.id);
  };

  if (method === 'GET' && !parts[2]) {
    const rows = await q(scoped().order('created_at', { ascending: false }).limit(500)) as Row[];
    const [records, names] = await Promise.all([latestFormalizations(ctx, rows.map(r => r.business_id)), agentNamesFor(ctx, desk)]);
    return { desk, fee: DESK_FEE, items: rows.map(r => shape(r, records.get(r.business_id), names, actor.id)) };
  }

  if (method === 'POST' && !parts[2]) {
    const input = { firstName: body.firstName, lastName: body.lastName, phone: body.phone || undefined, companyName: body.companyName, legalForm: body.legalForm, activity: body.activity, city: body.city, paperMandate: body.paperMandate };
    const err = deskEntrepreneurError(input);
    if (err) fail(400, 'INVALID_INPUT', err);
    const id = crypto.randomUUID();
    await q(db.from('businesses').insert({
      id, name: str(input.companyName), legal_form: String(input.legalForm), country: desk.country, activity: str(input.activity), city: str(input.city), status: 'DRAFT',
      onboarding_channel: 'partner', referrer_partner_id: desk.headUserId, campaign_id: `guichet-${desk.applicationId}`, initial_intent: 'NEW_ACTIVITY',
    }));
    await q(db.from('memberships').insert({ user_id: actor.id, business_id: id, role: 'OWNER' }));
    const row = await q(db.from('desk_dossiers').insert({
      application_id: desk.applicationId, agent_user_id: actor.id, business_id: id, first_name: str(input.firstName), last_name: str(input.lastName),
      phone: input.phone ? str(input.phone) : null, paper_mandate_confirmed_at: now(),
    }).select('*, businesses(name, legal_form, city, activity, country)').single()) as Row;
    await audit(id, 'BUSINESS_CREATED_DRAFT', id);
    await audit(id, 'DESK_DOSSIER_OPENED', row.id);
    { const { syncBusinessFiscal } = await import('./fiscal.server'); await syncBusinessFiscal(db, { id, country: desk.country, legal_form: String(input.legalForm) }).catch(e => console.error('fiscal', e)); }
    return shape(row, undefined, await agentNamesFor(ctx, desk), actor.id);
  }

  const dossierId = String(parts[2] ?? '');
  if (!UUID.test(dossierId)) fail(400, 'INVALID_INPUT', 'Dossier invalide.');
  const dossier = await q(scoped().eq('id', dossierId).maybeSingle()) as Row | null;
  if (!dossier) fail(404, 'NOT_FOUND', 'Dossier introuvable dans ton guichet.');
  if (method === 'GET' && !parts[3]) {
    const records = await latestFormalizations(ctx, [dossier.business_id]);
    return shape(dossier, records.get(dossier.business_id), await agentNamesFor(ctx, desk), actor.id);
  }
  if (method !== 'POST') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  // Only the agent holding the dossier acts on it; the head follows (and gets it back if the agent leaves).
  if (dossier.agent_user_id !== actor.id) fail(403, 'FORBIDDEN', 'Seul l’agent qui suit ce dossier peut agir dessus.');
  if (dossier.claimed_at) fail(409, 'INVALID_STATE', 'Cette entreprise a déjà été remise à son entrepreneur.');
  const record = (await latestFormalizations(ctx, [dossier.business_id])).get(dossier.business_id);
  const reload = async () => {
    const fresh = await q(scoped().eq('id', dossierId).single()) as Row;
    return shape(fresh, (await latestFormalizations(ctx, [dossier.business_id])).get(dossier.business_id), await agentNamesFor(ctx, desk), actor.id);
  };

  if (parts[3] === 'payment') {
    if (dossier.paid_at) fail(409, 'INVALID_STATE', 'Le paiement de ce dossier est déjà enregistré.');
    const err = deskReceiptError(body.receiptReference);
    if (err) fail(400, 'INVALID_INPUT', err);
    // The amount comes only from the server price list, never from the browser.
    const rows = await q(db.from('desk_dossiers').update({ paid_amount: DESK_FEE, paid_at: now(), receipt_reference: str(body.receiptReference), payment_recorded_by: actor.id }).eq('id', dossier.id).is('paid_at', null).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(dossier.business_id, 'DESK_PAYMENT_RECORDED', dossier.id);
    return reload();
  }
  if (parts[3] === 'signed-scan') {
    if (dossier.signed_scan_document_id) fail(409, 'INVALID_STATE', 'Le scan signé de ce dossier est déjà enregistré.');
    if (!record || !['APPROVED', 'PREPARED'].includes(record.status)) fail(409, 'NOT_READY', 'Fais signer les actes quand Legalis Africa a validé le dossier.');
    const documentId = str(body.documentId);
    const doc = UUID.test(documentId) ? await q(db.from('documents').select('id, category').eq('id', documentId).eq('business_id', dossier.business_id).maybeSingle()) as Row | null : null;
    if (!doc) fail(400, 'INVALID_INPUT', 'Ajoute d’abord le scan des actes signés.');
    const rows = await q(db.from('desk_dossiers').update({ signed_scan_document_id: doc.id, signed_scan_recorded_at: now(), signed_scan_recorded_by: actor.id }).eq('id', dossier.id).is('signed_scan_document_id', null).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(dossier.business_id, 'DESK_PAPER_SIGNATURE_RECORDED', doc.id);
    return reload();
  }
  if (parts[3] === 'handover') {
    if (record?.status !== 'OFFICIAL_PROOF_RECORDED') fail(409, 'NOT_READY', 'Le lien de remise est prêt quand l’entreprise est créée.');
    const token = newToken();
    const expires = new Date(Date.now() + DESK_HANDOVER_DAYS * 864e5).toISOString();
    // A new link replaces the previous one (lost paper, wrong number): only its fingerprint is stored.
    const rows = await q(db.from('desk_dossiers').update({ handover_token_hash: await ctx.sha(token), handover_expires_at: expires, handover_attempts: 0 }).eq('id', dossier.id).is('claimed_at', null).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await audit(dossier.business_id, 'DESK_HANDOVER_LINK_CREATED', dossier.id);
    return { path: `/remise/${token}`, expiresAt: expires };
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** The entrepreneur takes over the company created at the desk, with the link and their ID number. */
export async function acceptDeskHandover(ctx: DeskCtx, body: Row): Promise<unknown> {
  const { db, q, fail, actor, audit } = ctx;
  const token = str(body.token);
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) fail(400, 'INVALID_INPUT', 'Lien invalide.');
  const dossier = await q(db.from('desk_dossiers').select('*').eq('handover_token_hash', await ctx.sha(token)).maybeSingle()) as Row | null;
  if (!dossier || dossier.claimed_at) fail(404, 'NOT_FOUND', 'Ce lien n’est plus valable. Demande un nouveau lien à ton agent du guichet.');
  if (!dossier.handover_expires_at || Date.parse(dossier.handover_expires_at) < Date.now()) fail(410, 'EXPIRED', 'Ce lien a expiré. Demande un nouveau lien à ton agent du guichet.');
  if (dossier.handover_attempts >= DESK_MAX_HANDOVER_ATTEMPTS) fail(429, 'LOCKED', 'Trop d’essais. Demande un nouveau lien à ton agent du guichet.');
  if (dossier.agent_user_id === actor.id) fail(409, 'INVALID_STATE', 'Ce lien est destiné à l’entrepreneur, pas à l’agent du guichet.');
  const record = (await latestFormalizations(ctx, [dossier.business_id])).get(dossier.business_id);
  if (record?.status !== 'OFFICIAL_PROOF_RECORDED') fail(409, 'NOT_READY', 'L’entreprise n’est pas encore créée.');
  if (!sameIdNumber(body.idNumber, record.data?.idNumber)) {
    await q(db.from('desk_dossiers').update({ handover_attempts: dossier.handover_attempts + 1 }).eq('id', dossier.id).is('claimed_at', null));
    fail(403, 'ID_MISMATCH', 'Ce numéro ne correspond pas à la pièce d’identité du dossier.');
  }
  const rows = await q(db.from('desk_dossiers').update({ claimed_by: actor.id, claimed_at: now(), handover_token_hash: null }).eq('id', dossier.id).is('claimed_at', null).select('id')) as Row[];
  if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Cette entreprise vient d’être récupérée.');
  await q(db.from('memberships').upsert({ user_id: actor.id, business_id: dossier.business_id, role: 'OWNER' }, { onConflict: 'user_id,business_id' }));
  // The agency keeps its follow-up line in the desk, but no longer opens the company's data.
  await q(db.from('memberships').delete().eq('user_id', dossier.agent_user_id).eq('business_id', dossier.business_id));
  await audit(dossier.business_id, 'DESK_HANDOVER_ACCEPTED', dossier.id);
  return { businessId: dossier.business_id };
}

/** True for a desk account (agency head or agent) that is not Legalis Africa staff: it may only use the desk. */
export async function deskOnlyAccount(db: Row, userId: string): Promise<boolean> {
  const r = await db.rpc('agency_desk_role', { _user: userId });
  if (r.error) throw new Error('Une erreur interne empêche cette opération.');
  if (!r.data) return false;
  const admin = await db.rpc('has_role', { _user_id: userId, _role: 'admin' });
  return !admin.data;
}
