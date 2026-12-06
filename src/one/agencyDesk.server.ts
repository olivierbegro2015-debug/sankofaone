// Guichet numérique des agences : l'agent prépare et suit tout pour l'entrepreneur, qui signe sur papier au guichet.
// Each agent reaches only the dossiers it holds; the agency head sees every dossier of the agency and manages access.
import type { DeskCtx } from './stateDesk.server';
import type { InstCtx } from './desk/institution.server';
import { AGENCY_PROFESSIONS } from './partnerProfessions';
import { notifyUsers } from './notify.server';
import { roleUnitError } from './desk/roles';
import { readPages } from './pagedRead';
import {
  DESK_INVITE_DAYS, DESK_AGENT_RULES, deskAgentState, deskInviteError, deskRemovalError,
  DESK_FEE, DESK_HANDOVER_DAYS, DESK_MAX_HANDOVER_ATTEMPTS, DESK_PAGE_SIZE, deskEntrepreneurError, deskPage, deskRange, deskReceiptError, deskStage, sameIdNumber, type DeskRole,
} from './agencyDesk';

type Row = any;
export type AgencyDesk = { applicationId: string; organization: string; country: string; profession: string; role: DeskRole; headUserId: string; name: string };

const now = () => new Date().toISOString();
const DESK_LIST_LIMIT = 500;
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
  const rows = await readPages((a, b) => ctx.q(ctx.db.from('desk_dossiers').select('business_id').eq('agent_user_id', ctx.actor.id).is('claimed_at', null).order('id').range(a, b)) as Promise<Row[]>);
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

/** Why a person cannot be (or become) a desk agent, or '' when they can. Checked at invitation and again at acceptance. */
async function agentIneligible(ctx: DeskCtx, userId: string): Promise<string> {
  const { db, q } = ctx;
  const [partner, taken, state, owned, admin] = await Promise.all([
    q(db.from('partner_applications').select('id').eq('user_id', userId).maybeSingle()),
    q(db.from('desk_agents').select('id').eq('user_id', userId).eq('status', 'ACTIVE').maybeSingle()),
    q(db.from('state_agents').select('id').eq('user_id', userId).eq('active', true).maybeSingle()),
    q(db.from('memberships').select('business_id').eq('user_id', userId).limit(1)),
    db.rpc('has_role', { _user_id: userId, _role: 'admin' }),
  ]) as Row[];
  if (admin?.error) return 'Vérification impossible pour le moment. Réessaie plus tard.';
  if (admin?.data) return 'Un compte de l’équipe Legalis Africa ne peut pas être agent d’un guichet.';
  if (partner) return 'Ce compte est déjà un compte partenaire : utilise un compte réservé au guichet.';
  if (taken) return 'Cette personne est déjà agent d’un guichet.';
  if (state) return 'Cette personne est agent d’une administration.';
  // A desk account only sees the desk: never lock a person out of their own companies.
  if ((owned as Row[]).length) return 'Ce compte a déjà ses propres entreprises : il faut un compte réservé au guichet pour cet agent.';
  return '';
}

async function deskUnitFor(ctx: DeskCtx, appId: string, id: unknown) {
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  const r = await ctx.q(ctx.db.from('desk_units').select('id, kind, active, parent_id, name').eq('application_id', appId).eq('id', id).maybeSingle()) as Row | null;
  return r ? { id: r.id as string, kind: r.kind as 'REGION' | 'SITE' | 'CAMPAIGN' | 'TEAM' | 'COHORT', active: Boolean(r.active), parentId: r.parent_id as string | null, name: r.name as string } : null;
}

/** Pending invitation of the signed-in person (shown in their space so they accept or decline it themselves). */
export async function pendingDeskInvite(ctx: DeskCtx): Promise<{ id: string; organization: string; country: string; expiresAt: string } | null> {
  const rows = await ctx.q(ctx.db.from('desk_agents').select('id, application_id, invite_expires_at').eq('user_id', ctx.actor.id).eq('status', 'INVITED').gt('invite_expires_at', now()).order('invited_at', { ascending: false }).limit(1)) as Row[];
  if (!rows.length) return null;
  const app = await ctx.q(ctx.db.from('partner_applications').select('organization, country, status, profession').eq('id', rows[0].application_id).maybeSingle()) as Row | null;
  if (!app || app.status !== 'APPROVED' || !AGENCY_PROFESSIONS.includes(app.profession)) return null;
  return { id: rows[0].id, organization: app.organization, country: app.country, expiresAt: rows[0].invite_expires_at };
}

async function invitationsApi(ctx: DeskCtx, method: string, parts: string[], body: Row, desk: AgencyDesk | null): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (method === 'GET' && !parts[2]) return { invite: desk ? null : await pendingDeskInvite(ctx), rules: DESK_AGENT_RULES };
  const action = parts[3];
  if (method !== 'POST' || !parts[2] || !UUID.test(parts[2]) || (action !== 'accept' && action !== 'decline')) fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const inv = await q(db.from('desk_agents').select('id, application_id, user_id, status, invite_expires_at').eq('id', parts[2]).eq('user_id', actor.id).maybeSingle()) as Row | null;
  if (!inv || inv.status !== 'INVITED') fail(404, 'NOT_FOUND', 'Cette invitation n’existe plus.');
  if (deskAgentState({ status: inv.status, inviteExpiresAt: inv.invite_expires_at }) !== 'PENDING') fail(410, 'EXPIRED', 'Cette invitation a expiré. Demande à ton responsable de t’inviter à nouveau.');
  const app = await q(db.from('partner_applications').select('user_id, organization, status, profession').eq('id', inv.application_id).maybeSingle()) as Row | null;
  const event = (a: string) => q(db.from('desk_agent_events').insert({ application_id: inv.application_id, agent_id: inv.id, actor_id: actor.id, action: a }));
  if (action === 'decline') {
    await q(db.from('desk_agents').update({ status: 'DECLINED' }).eq('id', inv.id).eq('status', 'INVITED'));
    await event('DECLINED');
    if (app) await notifyUsers(db, [app.user_id], { title: 'Invitation refusée', body: `${actor.name || actor.email} a refusé l’invitation au guichet.`, dedupeKey: `desk-declined:${inv.id}` }).catch(() => []);
    return { ok: true };
  }
  if (body.rulesAccepted !== true) fail(400, 'INVALID_INPUT', 'Lis et accepte les règles du guichet pour continuer.');
  if (!app || app.status !== 'APPROVED' || !AGENCY_PROFESSIONS.includes(app.profession)) fail(409, 'INVALID_STATE', 'Ce guichet n’est plus actif.');
  const blocked = await agentIneligible(ctx, actor.id);
  if (blocked) fail(409, 'INVALID_STATE', blocked);
  const rows = await q(db.from('desk_agents').update({ status: 'ACTIVE', active: true, accepted_at: now() }).eq('id', inv.id).eq('status', 'INVITED').select('id')) as Row[];
  if (!rows.length) fail(409, 'INVALID_STATE', 'Cette invitation n’est plus en attente.');
  await event('ACCEPTED');
  await notifyUsers(db, [app.user_id], { title: 'Nouvel agent au guichet', body: `${actor.name || actor.email} a accepté ton invitation et peut maintenant préparer des dossiers.`, dedupeKey: `desk-accepted:${inv.id}` }).catch(() => []);
  return { ok: true };
}

/** Routes /v2/desk/* for the head and agents of a formalization agency. */
export async function agencyDeskApi(ctx: InstCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor, audit } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const desk = await agencyDeskFor(ctx);
  if (parts[1] === 'me' && method === 'GET') return { desk, fee: DESK_FEE };
  if (parts[1] === 'invitations') return invitationsApi(ctx, method, parts, body, desk);
  if (!desk) fail(403, 'FORBIDDEN', 'Espace réservé aux agents d’une agence partenaire du guichet numérique.');
  if (['profile', 'units', 'members', 'census', 'stats', 'export', 'tariffs', 'imports', 'aid', 'sharing'].includes(String(parts[1]))) {
    const { institutionApi } = await import('./desk/institution.server');
    return institutionApi(ctx, desk!, method, parts, body);
  }

  if (parts[1] === 'agents') {
    if (desk.role !== 'HEAD') fail(403, 'FORBIDDEN', 'Seul le responsable du guichet gère les accès des agents.');
    const appId = desk.applicationId;
    const event = (agentId: string, action: string, extra: { reason?: string | null; reassigned?: number } = {}) =>
      q(db.from('desk_agent_events').insert({ application_id: appId, agent_id: agentId, actor_id: actor.id, action, reason: extra.reason ?? null, reassigned: extra.reassigned ?? 0 }));
    if (method === 'GET' && !parts[2]) {
      // V6.3 C-06 : with « page », one page and the exact total; without it, the former capped list (older screens).
      const paged = body?.page !== undefined;
      const page = deskPage(body?.page);
      const base = db.from('desk_agents').select('id, user_id, name, email, status, role, unit_id, team_id, invited_at, invite_expires_at, accepted_at, created_at, deactivated_at, removed_reason', { count: 'exact' }).eq('application_id', appId).order('created_at', { ascending: false });
      const res = paged ? await base.range(...deskRange(page)) : await base.limit(300);
      if (res.error) fail(500, 'INTERNAL_ERROR', 'Chargement des agents impossible. Réessaie.');
      const rows = (res.data ?? []) as Row[];
      // Exact open-dossier counts per current agent (no row cap).
      const count = new Map<string, number>(await Promise.all(rows.filter(r => r.status === 'ACTIVE').map(async r => {
        const { count: n, error } = await db.from('desk_dossiers').select('id', { count: 'exact', head: true }).eq('application_id', appId).eq('agent_user_id', r.user_id).is('claimed_at', null);
        if (error) fail(500, 'INTERNAL_ERROR', 'Chargement des agents impossible. Réessaie.');
        return [String(r.user_id), n ?? 0] as const;
      })));
      const items = rows.map(r => ({ id: r.id, name: r.name, email: r.email, status: r.status, role: r.role, unitId: r.unit_id, teamId: r.team_id ?? null, invitedAt: r.invited_at, inviteExpiresAt: r.invite_expires_at, acceptedAt: r.accepted_at, createdAt: r.created_at, removedAt: r.deactivated_at, removedReason: r.removed_reason, openDossiers: count.get(r.user_id) ?? 0 }));
      return paged ? { page, pageSize: DESK_PAGE_SIZE, total: res.count ?? items.length, items } : items;
    }
    if (method === 'GET' && parts[2] === 'events') {
      const paged = body?.page !== undefined;
      const page = deskPage(body?.page);
      const base = db.from('desk_agent_events').select('id, agent_id, actor_id, action, details, reason, reassigned, created_at', { count: 'exact' }).eq('application_id', appId).order('created_at', { ascending: false });
      const res = paged ? await base.range(...deskRange(page)) : await base.limit(200);
      if (res.error) fail(500, 'INTERNAL_ERROR', 'Chargement du journal impossible. Réessaie.');
      const events = (res.data ?? []) as Row[];
      const ids = [...new Set(events.map(e => e.agent_id))];
      // Names of the agents named on this page only (no cap on the number of agents).
      const agents = ids.length ? await q(db.from('desk_agents').select('id, user_id, name').eq('application_id', appId).in('id', ids)) as Row[] : [];
      const byId = new Map(agents.map(a => [a.id, a]));
      const items = events.map(e => {
        const a = byId.get(e.agent_id);
        return { id: e.id, agentName: a?.name ?? '', action: e.action, details: e.details ?? null, reason: e.reason, reassigned: e.reassigned, by: e.actor_id === desk.headUserId ? 'HEAD' : 'AGENT', createdAt: e.created_at };
      });
      return paged ? { page, pageSize: DESK_PAGE_SIZE, total: res.count ?? items.length, items } : items;
    }
    if (method === 'POST' && !parts[2]) {
      const email = str(body.email).toLowerCase();
      const seats = await q(db.from('desk_agents').select('id, status, invite_expires_at').eq('application_id', appId).in('status', ['ACTIVE', 'INVITED']).limit(500)) as Row[];
      const used = seats.filter(s => deskAgentState({ status: s.status, inviteExpiresAt: s.invite_expires_at }) !== 'EXPIRED').length;
      const err = deskInviteError({ email, confirmMember: body.confirmMember }, used);
      if (err) fail(400, 'INVALID_INPUT', err);
      const role = body.role === undefined ? 'INTAKE_AGENT' : body.role;
      const unit = await deskUnitFor(ctx, appId, body.unitId);
      if (body.unitId && !unit) fail(400, 'INVALID_INPUT', 'Région ou site introuvable.');
      const roleErr = roleUnitError(role, unit);
      if (roleErr) fail(400, 'INVALID_INPUT', roleErr);
      const { confirmedProfileByEmail } = await import('./profileLookup.server');
      const profile = await confirmedProfileByEmail(db as never, email) as Row | null;
      if (!profile) fail(404, 'NOT_FOUND', 'Aucun compte Sankofa One avec cette adresse confirmée. L’agent doit d’abord s’inscrire et confirmer son e-mail.');
      if (profile.id === actor.id) fail(409, 'INVALID_STATE', 'Tu es déjà le responsable de ce guichet.');
      const blocked = await agentIneligible(ctx, profile.id);
      if (blocked) fail(409, 'INVALID_STATE', blocked);
      // A previous invitation to the same person is replaced (expired or not), never duplicated.
      await q(db.from('desk_agents').update({ status: 'CANCELLED' }).eq('application_id', appId).eq('user_id', profile.id).eq('status', 'INVITED'));
      const at = new Date();
      const row = await q(db.from('desk_agents').insert({
        application_id: appId, user_id: profile.id, name: profile.name || email.split('@')[0], email: profile.email || email, added_by: actor.id,
        status: 'INVITED', active: false, role, unit_id: unit?.id ?? null, invited_at: at.toISOString(), invite_expires_at: new Date(at.getTime() + DESK_INVITE_DAYS * 86_400_000).toISOString(),
      }).select('id, name, email, invite_expires_at').single()) as Row;
      await event(row.id, 'INVITED');
      await notifyUsers(db, [profile.id], { title: 'Invitation au guichet numérique', body: `${desk.organization} t’invite comme agent de son guichet. Ouvre Sankofa One pour accepter ou refuser.`, dedupeKey: `desk-invite:${row.id}` }).catch(() => []);
      return { id: row.id, name: row.name, email: row.email, status: 'INVITED', inviteExpiresAt: row.invite_expires_at };
    }
    if (method === 'POST' && parts[2] && parts[3] === 'role') {
      if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Agent invalide.');
      const target = await q(db.from('desk_agents').select('id, user_id, status, role, unit_id').eq('id', parts[2]).eq('application_id', appId).maybeSingle()) as Row | null;
      if (!target || (target.status !== 'ACTIVE' && target.status !== 'INVITED')) fail(404, 'NOT_FOUND', 'Agent introuvable ou accès retiré.');
      const unit = await deskUnitFor(ctx, appId, body.unitId);
      if (body.unitId && !unit) fail(400, 'INVALID_INPUT', 'Région ou site introuvable.');
      const roleErr = roleUnitError(body.role, unit);
      if (roleErr) fail(400, 'INVALID_INPUT', roleErr);
      const { deskCan } = await import('./desk/roles');
      const { holdsOpenCensus } = await import('./desk/institution.server');
      if (!deskCan(body.role, 'dossier.hold') && await holdsOpenCensus(ctx, appId, target.user_id)) fail(409, 'INVALID_STATE', 'Cette personne suit encore des dossiers : confie-les d’abord à un autre agent depuis chaque dossier.');
      await q(db.from('desk_agents').update({ role: body.role, unit_id: unit?.id ?? null }).eq('id', target.id));
      await q(db.from('desk_agent_events').insert({ application_id: appId, agent_id: target.id, actor_id: actor.id, action: 'ROLE_CHANGED', details: { from: target.role, to: body.role, fromUnit: target.unit_id, toUnit: unit?.id ?? null } }));
      return { ok: true };
    }
    if (method === 'POST' && parts[2] && parts[3] === 'team') {
      // LOT 3 COLLECTIF : équipe d'un agent (organisation du travail, jamais un périmètre d'accès), changement journalisé.
      if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Agent invalide.');
      const target = await q(db.from('desk_agents').select('id, status, unit_id, team_id').eq('id', parts[2]).eq('application_id', appId).maybeSingle()) as Row | null;
      if (!target || target.status !== 'ACTIVE') fail(404, 'NOT_FOUND', 'Agent introuvable ou accès retiré.');
      const teamId = body.teamId ? str(body.teamId) : null;
      if (teamId) {
        const { teamError } = await import('./desk/roles');
        const all = await readPages((a, b) => q(db.from('desk_units').select('id, kind, active, parent_id').eq('application_id', appId).order('id').range(a, b)) as Promise<Row[]>);
        const pick = (id: string | null) => { const u = id ? all.find(x => x.id === id) : null; return u ? { id: u.id as string, kind: u.kind, active: Boolean(u.active), parentId: u.parent_id as string | null } : null; };
        const err = teamError(pick(teamId), pick(target.unit_id), all.map(u => ({ id: u.id as string, parentId: u.parent_id as string | null })));
        if (err) fail(400, 'INVALID_INPUT', err);
      }
      if ((target.team_id ?? null) === teamId) return { ok: true };
      await q(db.from('desk_agents').update({ team_id: teamId }).eq('id', target.id));
      await q(db.from('desk_agent_events').insert({ application_id: appId, agent_id: target.id, actor_id: actor.id, action: 'TEAM_CHANGED', details: { fromTeam: target.team_id ?? null, toTeam: teamId } }));
      return { ok: true };
    }
    if (method === 'POST' && parts[2] && (parts[3] === 'cancel' || parts[3] === 'deactivate')) {
      if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Agent invalide.');
      const target = await q(db.from('desk_agents').select('id, user_id, name, status').eq('id', parts[2]).eq('application_id', appId).maybeSingle()) as Row | null;
      if (!target) fail(404, 'NOT_FOUND', 'Agent introuvable.');
      if (parts[3] === 'cancel') {
        if (target.status !== 'INVITED') fail(409, 'INVALID_STATE', 'Cette invitation n’est plus en attente.');
        await q(db.from('desk_agents').update({ status: 'CANCELLED' }).eq('id', target.id).eq('status', 'INVITED'));
        await event(target.id, 'CANCELLED');
        return { ok: true };
      }
      if (target.status !== 'ACTIVE') fail(409, 'INVALID_STATE', 'L’accès de cet agent est déjà retiré.');
      const others = await q(db.from('desk_agents').select('id, user_id').eq('application_id', appId).eq('status', 'ACTIVE').neq('id', target.id).limit(500)) as Row[];
      const err = deskRemovalError({ reason: body.reason, reassignTo: body.reassignTo }, new Set(others.map(o => String(o.id))));
      if (err) fail(400, 'INVALID_INPUT', err);
      const heir = body.reassignTo === 'HEAD' ? desk.headUserId : String(others.find(o => o.id === body.reassignTo).user_id);
      const rows = await q(db.from('desk_agents').update({ status: 'REMOVED', active: false, deactivated_at: now(), removed_reason: body.reason, removed_by: actor.id, reassigned_to: heir }).eq('id', target.id).eq('status', 'ACTIVE').select('id')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'L’accès de cet agent est déjà retiré.');
      // Access is cut first; then every open dossier goes to the chosen person so no entrepreneur is left without follow-up.
      const open = await q(db.from('desk_dossiers').select('id, business_id').eq('application_id', appId).eq('agent_user_id', target.user_id).is('claimed_at', null)) as Row[];
      for (const d of open) {
        await q(db.from('memberships').upsert({ user_id: heir, business_id: d.business_id, role: 'OWNER' }, { onConflict: 'user_id,business_id' }));
        await q(db.from('memberships').delete().eq('user_id', target.user_id).eq('business_id', d.business_id));
        await q(db.from('desk_dossiers').update({ agent_user_id: heir }).eq('id', d.id));
        await audit(d.business_id, 'DESK_DOSSIER_REASSIGNED', d.id);
      }
      const { reassignCensus } = await import('./desk/institution.server');
      const census = await reassignCensus(ctx, appId, target.user_id, heir);
      await event(target.id, 'REMOVED', { reason: body.reason, reassigned: Math.max(open.length, census) });
      await notifyUsers(db, [target.user_id], { title: 'Accès au guichet retiré', body: `Ton accès au guichet numérique de ${desk.organization} a été retiré par le responsable.`, dedupeKey: `desk-removed:${target.id}` }).catch(() => []);
      if (heir !== desk.headUserId && open.length) await notifyUsers(db, [heir], { title: 'Nouveaux dossiers à suivre', body: `${open.length} dossier(s) de ${target.name} te sont confiés par le responsable du guichet.`, dedupeKey: `desk-heir:${target.id}` }).catch(() => []);
      return { ok: true, reassigned: Math.max(open.length, census) };
    }
    fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }

  if (parts[1] !== 'dossiers') fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  const scoped = () => {
    const s = db.from('desk_dossiers').select('*, businesses(name, legal_form, city, activity, country)').eq('application_id', desk.applicationId);
    return desk.role === 'HEAD' ? s : s.eq('agent_user_id', actor.id);
  };

  if (method === 'GET' && !parts[2] && body?.page !== undefined) {
    // V6.3 C-06 : paginated legacy dossier list with the exact total.
    const page = deskPage(body.page);
    let c = db.from('desk_dossiers').select('*, businesses(name, legal_form, city, activity, country)', { count: 'exact' }).eq('application_id', desk.applicationId);
    if (desk.role !== 'HEAD') c = c.eq('agent_user_id', actor.id);
    const res = await c.order('created_at', { ascending: false }).range(...deskRange(page));
    if (res.error) fail(500, 'INTERNAL_ERROR', 'Chargement impossible. Réessaie.');
    const rows = (res.data ?? []) as Row[];
    const [records, names] = await Promise.all([latestFormalizations(ctx, rows.map(r => r.business_id)), agentNamesFor(ctx, desk)]);
    return { desk, fee: DESK_FEE, page, pageSize: DESK_PAGE_SIZE, total: res.count ?? rows.length, items: rows.map(r => shape(r, records.get(r.business_id), names, actor.id)) };
  }
  if (method === 'GET' && !parts[2]) {
    const rows = await q(scoped().order('created_at', { ascending: false }).limit(DESK_LIST_LIMIT)) as Row[];
    // The total is returned so the screen says when only the latest dossiers are listed.
    let total = rows.length;
    if (rows.length === DESK_LIST_LIMIT) {
      let c = db.from('desk_dossiers').select('id', { count: 'exact', head: true }).eq('application_id', desk.applicationId);
      if (desk.role !== 'HEAD') c = c.eq('agent_user_id', actor.id);
      const { count, error } = await c;
      if (!error && count) total = count;
    }
    const [records, names] = await Promise.all([latestFormalizations(ctx, rows.map(r => r.business_id)), agentNamesFor(ctx, desk)]);
    return { desk, fee: DESK_FEE, total, items: rows.map(r => shape(r, records.get(r.business_id), names, actor.id)) };
  }

  if (method === 'POST' && !parts[2]) fail(410, 'REPLACED', 'Les nouveaux entrepreneurs se recensent avec « + Recenser un entrepreneur ».');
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

  if (parts[3] === 'payment') fail(410, 'REPLACED', 'Les paiements s’enregistrent maintenant dans les frais du dossier, avec leur reçu.');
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
  const { db, q, actor, audit } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const token = str(body.token);
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) fail(400, 'INVALID_INPUT', 'Lien invalide.');
  const dossier = await q(db.from('desk_dossiers').select('*').eq('handover_token_hash', await ctx.sha(token)).maybeSingle()) as Row | null;
  if (!dossier || dossier.claimed_at) fail(404, 'NOT_FOUND', 'Ce lien n’est plus valable. Demande un nouveau lien à ton agent du guichet.');
  if (!dossier.handover_expires_at || Date.parse(dossier.handover_expires_at) < Date.now()) fail(410, 'EXPIRED', 'Ce lien a expiré. Demande un nouveau lien à ton agent du guichet.');
  if (dossier.handover_attempts >= DESK_MAX_HANDOVER_ATTEMPTS) fail(429, 'LOCKED', 'Trop d’essais. Demande un nouveau lien à ton agent du guichet.');
  if (dossier.agent_user_id === actor.id) fail(409, 'INVALID_STATE', 'Ce lien est destiné à l’entrepreneur, pas à l’agent du guichet.');
  // Current or former agents of this desk (removed included) can never claim one of its companies.
  const deskStaff = await q(db.from('desk_agents').select('id').eq('application_id', dossier.application_id).eq('user_id', actor.id).limit(1)) as Row[];
  if (deskStaff.length) fail(409, 'INVALID_STATE', 'Ce lien est destiné à l’entrepreneur, pas à l’agent du guichet.');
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
  if (admin.error) throw new Error('Une erreur interne empêche cette opération.');
  return !admin.data;
}
