// Guichet numérique V6.1 (GUDE-PME en Côte d'Ivoire, agences PME ailleurs) : organisation, recensement, orientation,
// suivi en 16 étapes, contrôle juridique par l'agence, frais selon la convention, tableau de bord et exports.
// Reached only through agencyDeskApi (desk accounts) and adminDeskApi (global Legalis Africa admins). Every
// permission and scope check is done here, on rows reloaded from the database, never from the browser.
import { visibleDuplicates } from './duplicates';
import type { DeskCtx } from '../stateDesk.server';
import type { AgencyDesk } from '../agencyDesk.server';
import type { Business, RecordItem } from '../types';
import { notifyUsers } from '../notify.server';
import { countryPack } from '../countries';
import { OHADA_DESKS } from '../legalStructures';
import { toCsv } from '../csv';
import { dossierChecks } from '../compliance';
import { deskReceiptError } from '../agencyDesk';
import { toBusiness, toRecord, toDoc, b64encode } from '../engineBase.server';
import { deskCan, deskActions, isInstitutionRole, roleUnitError, scopeFor, placeFromUnit, canReceive, unitError, campaignDetailsError, cohortError, ROLE_LABELS, type DeskAction, type InstitutionRole, type Scope, type Unit, type CampaignDetails } from './roles';
import { censusError, proposeSituation, orientationFor, orientationError, phoneKey, nameKey, textKey, duplicateReasons, CENSUS_INFO_VERSION, SITUATIONS, ABANDON_REASONS, SECTORS, PATH_LABELS, type Situation, type CensusInput } from './census';
import { flowStatus, flowActionAllowed, withMilestone, isLate, flowLabel, type FlowAction, type FlowFacts, type FlowStatus } from './flow';
import { tariffError, defaultTariff, chargesFor, entrepreneurDue, settlementRefError, FEE_LABELS, type Tariff, type ChargeRow } from './tariff';
import { deskIndicators, indicatorRows, type StatRow, type StatCharge } from './stats';
import { aidStepApi, aidUsageApi, aidView, chargesWithAid, parseAidPolicy, type AidRights } from './aid.server';
import { sharingApi, sharingConsentApi, sharingView, type SharingRights } from './sharing.server';
import { followupPlan, followupCheckError, riskAlerts, FOLLOWUP_STEPS, type FollowupStepId, type Risk } from './followup';
import { readPages } from '../pagedRead';

type Row = any;
export type InstCtx = DeskCtx & { checkDossier: (business: Business, record: RecordItem) => Promise<void> };
export type Member = { userId: string; name: string; role: InstitutionRole; isHead: boolean; unit: Unit | null; scope: Scope };

const now = () => new Date().toISOString();
const UUID = /^[0-9a-f-]{36}$/i;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const NONE = '00000000-0000-0000-0000-000000000000';
const RECORD_COMPLETE_FIELDS = ['companyName', 'legalForm', 'manager', 'activity', 'city'];
const authorityOf = (country: string) => country === 'CI' ? 'le CEPICI' : OHADA_DESKS[country]?.desk.split(' — ')[0] ?? 'l’administration compétente du pays';

const toUnit = (r: Row): Unit & { details: CampaignDetails; createdAt: string } => ({ id: r.id, kind: r.kind, parentId: r.parent_id, name: r.name, active: r.active, details: r.details ?? {}, createdAt: r.created_at });
async function loadUnits(ctx: DeskCtx, app: string) {
  return ((await readPages((a, b) => ctx.q(ctx.db.from('desk_units').select('*').eq('application_id', app).order('created_at').order('id').range(a, b)) as Promise<Row[]>))).map(toUnit);
}
async function loadUnit(ctx: DeskCtx, app: string, id: unknown) {
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  const r = await ctx.q(ctx.db.from('desk_units').select('*').eq('application_id', app).eq('id', id).maybeSingle()) as Row | null;
  return r ? toUnit(r) : null;
}

/** Role and scope of the signed-in desk account (the head is the national direction). */
export async function memberOf(ctx: DeskCtx, desk: AgencyDesk): Promise<Member> {
  if (desk.role === 'HEAD') return { userId: ctx.actor.id, name: desk.name, role: 'NATIONAL_ADMIN', isHead: true, unit: null, scope: { kind: 'ALL' } };
  const a = await ctx.q(ctx.db.from('desk_agents').select('role, unit_id').eq('user_id', ctx.actor.id).eq('application_id', desk.applicationId).eq('status', 'ACTIVE').maybeSingle()) as Row | null;
  if (!a) ctx.fail(403, 'FORBIDDEN', 'Ton accès au guichet n’est plus actif.');
  const role: InstitutionRole = isInstitutionRole(a.role) ? a.role : 'INTAKE_AGENT';
  const unit = a.unit_id ? await loadUnit(ctx, desk.applicationId, a.unit_id) : null;
  return { userId: ctx.actor.id, name: desk.name, role, isHead: false, unit, scope: scopeFor({ role, userId: ctx.actor.id, unit }) };
}
const need = (ctx: DeskCtx, m: Member, action: DeskAction, message = 'Ton rôle au guichet ne permet pas cette action.') => { if (!deskCan(m.role, action)) ctx.fail(403, 'FORBIDDEN', message); };
const scopeQuery = (query: any, s: Scope) => s.kind === 'OWN' ? query.eq('agent_user_id', s.userId) : s.kind === 'SITE' ? query.eq('site_id', s.id) : s.kind === 'REGION' ? query.eq('region_id', s.id) : query;
const aidRights = (ctx: DeskCtx, m: Member, r: Row): AidRights => ({
  propose: deskCan(m.role, 'aid.propose') && (inMyScope(m, r) || r.agent_user_id === ctx.actor.id),
  decide: deskCan(m.role, 'aid.decide') && inMyScope(m, r),
});
const sharingRights = (ctx: DeskCtx, m: Member, r: Row): SharingRights => ({ consent: deskCan(m.role, 'sharing.consent') && (inMyScope(m, r) || r.agent_user_id === ctx.actor.id) });
const inMyScope = (m: Member, r: Row) => m.scope.kind === 'ALL' || (m.scope.kind === 'OWN' ? r.agent_user_id === m.scope.userId : m.scope.kind === 'SITE' ? r.site_id === m.scope.id : r.region_id === m.scope.id);

/** Active people of the desk with their role (head included) — used for names and assignments. */
async function membersOf(ctx: DeskCtx, desk: AgencyDesk) {
  const [agents, head] = await Promise.all([
    ctx.q(ctx.db.from('desk_agents').select('user_id, name, role, unit_id, team_id, status').eq('application_id', desk.applicationId).limit(500)) as Promise<Row[]>,
    ctx.q(ctx.db.from('profiles').select('id, name').eq('id', desk.headUserId).maybeSingle()) as Promise<Row | null>,
  ]);
  const names = new Map<string, string>(agents.map(a => [String(a.user_id), String(a.name)]));
  names.set(desk.headUserId, head?.name ? `${head.name} (direction)` : 'Direction nationale');
  const active = [{ userId: desk.headUserId, name: names.get(desk.headUserId)!, role: 'NATIONAL_ADMIN' as InstitutionRole, unitId: null as string | null, teamId: null as string | null }, ...agents.filter(a => a.status === 'ACTIVE').map(a => ({ userId: String(a.user_id), name: String(a.name), role: (isInstitutionRole(a.role) ? a.role : 'INTAKE_AGENT') as InstitutionRole, unitId: a.unit_id as string | null, teamId: (a.team_id ?? null) as string | null }))];
  // Current team of every agent (removed agents included, so past work stays counted in their last team).
  const teams = new Map<string, string>(agents.filter(a => a.team_id).map(a => [String(a.user_id), String(a.team_id)]));
  return { names, active, teams };
}

// ---------- Faits et étapes ----------
async function factsFor(ctx: DeskCtx, rows: Row[]): Promise<Map<string, FlowFacts & { charges: Row[]; dossier: Row | null; recordRow: Row | null }>> {
  const { db, q } = ctx;
  const dossierIds = rows.map(r => r.dossier_id).filter(Boolean);
  const dossiers = dossierIds.length ? await q(db.from('desk_dossiers').select('id, business_id, agent_user_id, signed_scan_document_id, signed_scan_recorded_at, claimed_at, handover_expires_at').in('id', dossierIds)) as Row[] : [];
  const byDossier = new Map(dossiers.map(d => [d.id, d]));
  const bids = dossiers.map(d => d.business_id);
  const records = bids.length ? await q(db.from('records').select('id, business_id, status, data, updated_at, revision, title').eq('kind', 'formalizations').in('business_id', bids).order('updated_at', { ascending: false })) as Row[] : [];
  const byBusiness = new Map<string, Row>(); for (const r of records) if (!byBusiness.has(r.business_id)) byBusiness.set(r.business_id, r);
  const charges = rows.length ? await q(db.from('desk_charges').select('*').in('census_id', rows.map(r => r.id))) as Row[] : [];
  const out = new Map();
  for (const r of rows) {
    const d = r.dossier_id ? byDossier.get(r.dossier_id) ?? null : null;
    const rec = d ? byBusiness.get(d.business_id) ?? null : null;
    const own = charges.filter(c => c.census_id === r.id);
    const complete = Boolean(rec && typeof rec.data?.idDocumentId === 'string' && RECORD_COMPLETE_FIELDS.every(k => str(rec.data?.[k])));
    out.set(r.id, {
      diagnosedAt: r.diagnosed_at, orientationValidatedAt: r.orientation_validated_at, dossierOpened: Boolean(d),
      record: rec ? { status: rec.status, complete } : null, signedScan: Boolean(d?.signed_scan_document_id),
      entrepreneurDue: entrepreneurDue(own as ChargeRow[]), instructionAt: r.instruction_at,
      complementOpen: Boolean(r.complement_requested_at && (!r.complement_resolved_at || r.complement_resolved_at < r.complement_requested_at)),
      refusalAt: r.refusal_at, delivered: Boolean(d?.claimed_at || r.delivered_at), followupStartedAt: r.followup_started_at,
      charges: own, dossier: d, recordRow: rec,
    });
  }
  return out;
}

/** Charges of a dossier, once, from the validated convention (or the public price list): never rewritten. */
async function ensureCharges(ctx: DeskCtx, app: string, censusId: string) {
  const existing = await ctx.q(ctx.db.from('desk_charges').select('id').eq('census_id', censusId).limit(1)) as Row[];
  if (existing.length) return;
  const approved = await ctx.q(ctx.db.from('desk_tariffs').select('id, version, mode, lines').eq('application_id', app).eq('status', 'APPROVED').maybeSingle()) as Row | null;
  const tariff: Tariff = approved ? { mode: approved.mode, lines: approved.lines } : defaultTariff();
  // A validated campaign aid moves its covered part to the agency (paid by the institution or its funder).
  const rows = (await chargesWithAid(ctx, censusId, tariff)).map(c => ({ application_id: app, census_id: censusId, fee_type: c.type, payer: c.payer, amount: c.amount, status: c.status, tariff_id: approved?.id ?? null, tariff_version: approved?.version ?? null }));
  if (rows.length) await ctx.q(ctx.db.from('desk_charges').upsert(rows, { onConflict: 'census_id,fee_type,payer', ignoreDuplicates: true }));
}

const event = (ctx: DeskCtx, app: string, censusId: string, action: string, extra: { from?: string | null; to?: string | null; note?: string | null; system?: boolean } = {}) =>
  ctx.q(ctx.db.from('desk_dossier_events').insert({ application_id: app, census_id: censusId, actor_id: extra.system ? null : ctx.actor.id, action, from_status: extra.from ?? null, to_status: extra.to ?? null, note: extra.note?.slice(0, 2000) ?? null }));

/** Recomputes and stores the step of these rows (and of rows flagged by a dossier change). */
async function syncRows(ctx: DeskCtx, app: string, rows: Row[], system: boolean) {
  if (!rows.length) return;
  for (const r of rows) if (r.dossier_id) await ensureCharges(ctx, app, r.id);
  const facts = await factsFor(ctx, rows);
  for (const r of rows) {
    const f = facts.get(r.id)!;
    const { status } = flowStatus(f);
    const patch: Row = { needs_sync: false };
    if (!r.name_key) patch.name_key = nameKey({ firstName: r.first_name, lastName: r.last_name, usualName: r.usual_name });
    if (!r.commune_key && r.commune) patch.commune_key = textKey(r.commune);
    if (status !== r.status) {
      const at = now();
      Object.assign(patch, { status, status_at: at, milestones: withMilestone(r.milestones ?? {}, status as FlowStatus, at) });
    }
    if (Object.keys(patch).length > 1 || r.needs_sync) await ctx.q(ctx.db.from('desk_census').update(patch).eq('id', r.id));
    if (status !== r.status) { await event(ctx, app, r.id, 'STATUS', { from: r.status, to: status, system }); Object.assign(r, patch); }
  }
}
async function syncPending(ctx: DeskCtx, app: string) {
  for (let i = 0; i < 10; i++) {
    const rows = await ctx.q(ctx.db.from('desk_census').select('*').eq('application_id', app).eq('needs_sync', true).limit(100)) as Row[];
    if (!rows.length) return;
    await syncRows(ctx, app, rows, true);
    if (rows.length < 100) return;
  }
}

// ---------- Mise en forme ----------
const displayName = (r: Row) => [r.first_name, r.last_name].filter(Boolean).join(' ') || r.usual_name;
type Extras = { due: number; done: Partial<Record<FollowupStepId, string>> };
/** Fixed-rule risk alerts of one row (src/one/desk/followup.ts). */
function risksOf(r: Row, x: Extras, now: number): Risk[] {
  const late = followupPlan(r.followup_started_at, x.done, now).filter(p => p.state === 'LATE').length;
  return riskAlerts({ status: r.status, statusAt: r.status_at, createdAt: r.created_at, abandonedAt: r.abandoned_at, phone: r.phone, complementRequestedAt: r.complement_requested_at, entrepreneurDue: x.due, path: r.orientation_path, followupLate: late }, now);
}
/** Entrepreneur amounts still due and follow-up check-ins done, for a set of rows (one query each). */
async function extrasFor(ctx: DeskCtx, ids: string[]): Promise<Map<string, Extras>> {
  const out = new Map<string, Extras>(ids.map(id => [id, { due: 0, done: {} }]));
  if (!ids.length) return out;
  const [charges, checks] = await Promise.all([
    readPages((a, b) => ctx.q(ctx.db.from('desk_charges').select('census_id, amount').in('census_id', ids).eq('payer', 'ENTREPRENEUR').eq('status', 'DUE').order('id').range(a, b)) as Promise<Row[]>),
    readPages((a, b) => ctx.q(ctx.db.from('desk_dossier_events').select('census_id, note, created_at').in('census_id', ids).eq('action', 'FOLLOWUP_DONE').order('id').range(a, b)) as Promise<Row[]>),
  ]);
  for (const c of charges) out.get(c.census_id)!.due += c.amount;
  for (const e of checks) { const step = String(e.note ?? '').split(':')[0] as FollowupStepId; const x = out.get(e.census_id)!; if (FOLLOWUP_STEPS.some(f => f.id === step) && !x.done[step]) x.done[step] = e.created_at; }
  return out;
}

function listItem(r: Row, names: Map<string, string>, viewer: string, x: Extras = { due: 0, done: {} }) {
  return {
    risks: risksOf(r, x, Date.now()),
    id: r.id, reference: r.reference, name: displayName(r), usualName: r.usual_name, commune: r.commune, city: r.city, sector: r.sector, trade: r.trade,
    status: r.status as FlowStatus, statusAt: r.status_at, abandoned: Boolean(r.abandoned_at), duplicateOf: r.duplicate_of, duplicateSuspects: r.duplicate_suspects,
    agentName: names.get(r.agent_user_id) ?? '', mine: r.agent_user_id === viewer, regionId: r.region_id, siteId: r.site_id, campaignId: r.campaign_id, cohortId: r.cohort_id ?? null,
    createdAt: r.created_at, late: isLate({ status: r.status, statusAt: r.status_at, abandonedAt: r.abandoned_at, path: r.orientation_path }, Date.now()),
  };
}

async function detail(ctx: DeskCtx, desk: AgencyDesk, m: Member, r: Row) {
  const [facts, people, extras] = await Promise.all([factsFor(ctx, [r]), membersOf(ctx, desk), extrasFor(ctx, [r.id])]);
  const f = facts.get(r.id)!;
  const x = extras.get(r.id)!;
  const { blockers } = flowStatus(f);
  const pack = countryPack(r.country);
  const situation = (r.situation ?? r.proposed_situation) as Situation;
  const answers = { trade: r.trade, sector: r.sector, existing: r.existing, workers: r.workers, partners: r.partners, revenueBand: r.revenue_band, hasRccm: r.has_rccm, hasDfe: r.has_dfe, needsLicense: r.needs_license };
  const holder = r.agent_user_id === ctx.actor.id && deskCan(m.role, 'dossier.hold');
  const supervise = deskCan(m.role, 'dossier.assign') && inMyScope(m, r);
  const reviewer = deskCan(m.role, 'legal.review') && inMyScope(m, r) && r.agent_user_id !== ctx.actor.id && r.created_by !== ctx.actor.id;
  const showJournal = holder || (deskCan(m.role, 'journal.view') && inMyScope(m, r));
  const [aid, sharing] = await Promise.all([aidView(ctx, desk.applicationId, r, aidRights(ctx, m, r), people.names), sharingView(ctx, desk, r, sharingRights(ctx, m, r))]);
  const events = showJournal ? await ctx.q(ctx.db.from('desk_dossier_events').select('id, actor_id, action, from_status, to_status, note, created_at').eq('census_id', r.id).order('created_at', { ascending: true }).limit(300)) as Row[] : [];
  const d = f.dossier, rec = f.recordRow;
  const actions = (['diagnose', 'orient', 'open', 'instruction', 'complement', 'complement-resolved', 'refusal', 'delivered', 'followup', 'abandon', 'resume'] as FlowAction[])
    .filter(a => flowActionAllowed(a, r.status, Boolean(r.abandoned_at), r.orientation_path) && (holder || ((a === 'abandon' || a === 'resume') && supervise)));
  if (actions.includes('delivered') && d?.claimed_at) actions.splice(actions.indexOf('delivered'), 1);
  return {
    ...listItem(r, people.names, ctx.actor.id, x),
    followup: followupPlan(r.followup_started_at, x.done, Date.now()),
    firstName: r.first_name, lastName: r.last_name, phone: r.phone, regionLabel: r.region_label, district: r.district, location: r.location, language: r.language, channel: r.channel,
    startedOn: r.started_on, existing: r.existing, workers: r.workers, partners: r.partners, revenueBand: r.revenue_band, hasRccm: r.has_rccm, hasDfe: r.has_dfe, otherProof: r.other_proof,
    needsLicense: r.needs_license, need: r.priority_need, infoGivenAt: r.info_given_at, legalBasis: r.legal_basis, mandateAt: r.mandate_at, mandateReference: r.mandate_reference,
    proposedSituation: r.proposed_situation, situation: r.situation, situationNote: r.situation_note, diagnosedAt: r.diagnosed_at,
    path: r.orientation_path, pathLabel: r.orientation_path ? PATH_LABELS[r.orientation_path as keyof typeof PATH_LABELS] : null, form: r.orientation_form, orientationValidatedAt: r.orientation_validated_at,
    orientation: orientationFor(situation, answers, { code: r.country, ohada: Boolean(pack?.ohada), authority: authorityOf(r.country) }),
    instructionAt: r.instruction_at, complementRequestedAt: r.complement_requested_at, complementNote: r.complement_note, complementResolvedAt: r.complement_resolved_at,
    refusalAt: r.refusal_at, refusalNote: r.refusal_note, deliveredAt: r.delivered_at, followupStartedAt: r.followup_started_at, abandonedAt: r.abandoned_at, abandonReason: r.abandon_reason,
    milestones: r.milestones ?? {}, blockers, country: r.country, aid, sharing,
    dossier: d ? { id: d.id, businessId: d.business_id, recordId: rec?.id ?? null, recordStatus: rec?.status ?? null, signedScanAt: d.signed_scan_recorded_at, claimedAt: d.claimed_at, handoverExpiresAt: d.claimed_at ? null : d.handover_expires_at, reviewNote: rec?.data?.reviewNote ?? null, reviewType: rec?.data?.reviewType ?? null } : null,
    charges: f.charges.map(c => ({ id: c.id, type: c.fee_type, label: FEE_LABELS[c.fee_type as keyof typeof FEE_LABELS] ?? c.fee_type, payer: c.payer, amount: c.amount, status: c.status, receiptReference: c.receipt_reference, settlementReference: c.settlement_reference, paidAt: c.paid_at, tariffVersion: c.tariff_version })),
    can: { holder, supervise, review: reviewer && rec?.status === 'IN_REVIEW', pay: deskCan(m.role, 'payment.record') && inMyScope(m, r), actions },
    events: events.map(e => ({ id: e.id, action: e.action, from: e.from_status, to: e.to_status, note: e.note, by: e.actor_id ? people.names.get(e.actor_id) ?? 'Agent' : 'Sankofa One', createdAt: e.created_at })),
  };
}

async function loadCensus(ctx: DeskCtx, desk: AgencyDesk, id: unknown): Promise<Row> {
  if (typeof id !== 'string' || !UUID.test(id)) ctx.fail(400, 'INVALID_INPUT', 'Recensement invalide.');
  const r = await ctx.q(ctx.db.from('desk_census').select('*').eq('application_id', desk.applicationId).eq('id', id).maybeSingle()) as Row | null;
  if (!r) ctx.fail(404, 'NOT_FOUND', 'Recensement introuvable dans ton guichet.');
  return r;
}

// ---------- Recensement ----------
const pickInput = (b: Row): CensusInput => ({
  firstName: b.firstName, lastName: b.lastName, usualName: b.usualName, phone: b.phone || undefined, regionLabel: b.regionLabel, city: b.city, commune: b.commune, district: b.district, location: b.location,
  language: b.language, channel: b.channel, trade: b.trade, sector: b.sector, startedOn: b.startedOn, existing: b.existing, workers: b.workers, partners: b.partners,
  revenueBand: b.revenueBand || undefined, hasRccm: b.hasRccm, hasDfe: b.hasDfe, otherProof: b.otherProof, needsLicense: b.needsLicense, need: b.need, infoGiven: b.infoGiven, mandate: b.mandate, mandateReference: b.mandateReference,
});

/** Doublons possibles : détails seulement dans le périmètre de l'agent ; ailleurs, un seul signal sans nom, référence ni statut. */

async function createCensus(ctx: DeskCtx, desk: AgencyDesk, m: Member, body: Row, opts: { importId?: string; people?: Awaited<ReturnType<typeof membersOf>> } = {}) {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  need(ctx, m, 'census.create', 'Ton rôle ne permet pas de recenser des entrepreneurs.');
  const v = pickInput(body);
  const err = censusError(v, now().slice(0, 10));
  if (err) fail(400, 'INVALID_INPUT', err);
  const requestId = str(body.clientRequestId);
  if (requestId && !/^[A-Za-z0-9_-]{8,80}$/.test(requestId)) fail(400, 'INVALID_INPUT', 'Identifiant d’envoi invalide.');
  const people = opts.people ?? await membersOf(ctx, desk);
  if (requestId) {
    // Same sending replayed (lost connection, double tap): the census already created is returned, never a second one.
    const prior = await q(db.from('desk_census').select('*').eq('application_id', desk.applicationId).eq('client_request_id', requestId).maybeSingle()) as Row | null;
    if (prior) return { created: listItem(prior, people.names, actor.id), duplicates: [], replayed: true };
  }
  let campaign = null as null | ReturnType<typeof toUnit>;
  if (body.campaignId) {
    campaign = await loadUnit(ctx, desk.applicationId, body.campaignId);
    if (!campaign || campaign.kind !== 'CAMPAIGN' || !campaign.active) fail(400, 'INVALID_INPUT', 'Cette campagne n’existe pas ou est terminée.');
  }
  let cohort = null as null | ReturnType<typeof toUnit>;
  if (body.cohortId) {
    // A beneficiary group always sits in one campaign: the census joins both (campaign inferred from the group).
    cohort = await loadUnit(ctx, desk.applicationId, body.cohortId);
    const cErr = cohortError(cohort, campaign?.id ?? null);
    if (cErr) fail(400, 'INVALID_INPUT', cErr);
    if (!campaign) {
      campaign = await loadUnit(ctx, desk.applicationId, cohort!.parentId);
      if (!campaign || campaign.kind !== 'CAMPAIGN' || !campaign.active) fail(400, 'INVALID_INPUT', 'La campagne de ce groupe est terminée.');
    }
  }
  let place = placeFromUnit(m.unit);
  if (!place.regionId && !place.siteId && campaign?.parentId) place = placeFromUnit(await loadUnit(ctx, desk.applicationId, campaign.parentId));
  const keys = { phoneKey: phoneKey(v.phone), nameKey: nameKey(v), communeKey: textKey(v.commune) };
  const filters = [keys.communeKey ? `commune_key.eq.${keys.communeKey.replace(/[^a-z0-9 ]/g, '')}` : '', keys.phoneKey ? `phone_key.eq.${keys.phoneKey}` : ''].filter(Boolean).join(',');
  const pool = filters ? await q(db.from('desk_census').select('id, reference, first_name, last_name, usual_name, commune, status, phone_key, name_key, commune_key, duplicate_of, agent_user_id, site_id, region_id').eq('application_id', desk.applicationId).or(filters).limit(500)) as Row[] : [];
  const suspects = pool.filter(p => !p.duplicate_of && duplicateReasons(keys, { phoneKey: p.phone_key, nameKey: p.name_key || nameKey({ firstName: p.first_name, lastName: p.last_name, usualName: p.usual_name }), communeKey: p.commune_key }).length);
  const candidates = suspects.slice(0, 10).map(p => ({ id: p.id, reference: p.reference, name: displayName(p), commune: p.commune, status: p.status, reasons: duplicateReasons(keys, { phoneKey: p.phone_key, nameKey: p.name_key || nameKey({ firstName: p.first_name, lastName: p.last_name, usualName: p.usual_name }), communeKey: p.commune_key }), visible: inMyScope(m, p) }));
  if (candidates.length && body.confirmNotDuplicate !== true) return { created: null, duplicates: visibleDuplicates(candidates), replayed: false };
  const pack = countryPack(desk.country);
  const at = now();
  const insert = {
    application_id: desk.applicationId, country: desk.country, agent_user_id: actor.id, created_by: actor.id, region_id: place.regionId, site_id: place.siteId, campaign_id: campaign?.id ?? null, cohort_id: cohort?.id ?? null,
    client_request_id: requestId || null, first_name: str(v.firstName), last_name: str(v.lastName), usual_name: str(v.usualName), name_key: keys.nameKey,
    phone: str(v.phone) || null, phone_key: keys.phoneKey, region_label: str(v.regionLabel), city: str(v.city), commune: str(v.commune), district: str(v.district), commune_key: keys.communeKey,
    location: str(v.location), language: str(v.language), channel: v.channel, trade: str(v.trade), sector: v.sector, started_on: str(v.startedOn), existing: v.existing, workers: v.workers,
    partners: v.partners, revenue_band: v.revenueBand ?? null, has_rccm: v.hasRccm, has_dfe: v.hasDfe, other_proof: str(v.otherProof), needs_license: v.needsLicense, priority_need: v.need,
    info_given_at: at, info_version: CENSUS_INFO_VERSION, info_language: str(v.language), legal_basis: v.mandate === true ? 'INFORMED_MANDATE' : 'INFORMED_ONLY',
    mandate_at: v.mandate === true ? at : null, mandate_reference: v.mandate === true ? str(v.mandateReference) || null : null,
    proposed_situation: proposeSituation(v, Boolean(pack?.ohada)), duplicate_suspects: candidates.length, status: 'RECENSE', status_at: at, milestones: { RECENSE: at },
    import_id: opts.importId ?? null,
  };
  const { data: row, error } = await db.from('desk_census').insert(insert).select('*').single();
  if (error) {
    if (error.code === '23505' && requestId) {
      const prior = await q(db.from('desk_census').select('*').eq('application_id', desk.applicationId).eq('client_request_id', requestId).single()) as Row;
      return { created: listItem(prior, people.names, actor.id), duplicates: [], replayed: true };
    }
    console.error('desk census insert', error.message);
    fail(500, 'INTERNAL_ERROR', 'Enregistrement impossible. Réessaie.');
  }
  await event(ctx, desk.applicationId, row.id, 'CENSUS_CREATED', { to: 'RECENSE', note: candidates.length ? `Doublons possibles vus et écartés par l’agent : ${candidates.map(c => c.reference).join(', ')}` : null });
  return { created: listItem(row, people.names, actor.id), duplicates: [], replayed: false };
}

const SEARCH = /[^\p{L}\p{N} '-]/gu;
async function listCensus(ctx: DeskCtx, desk: AgencyDesk, m: Member, body: Row) {
  const { db, q } = ctx;
  await syncPending(ctx, desk.applicationId);
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(body.page)) || 1));
  const pageSize = Math.min(100, Math.max(5, Math.floor(Number(body.pageSize)) || 25));
  let query = scopeQuery(db.from('desk_census').select('*', { count: 'exact' }).eq('application_id', desk.applicationId), m.scope);
  if (typeof body.status === 'string' && /^[A-Z_]{4,30}$/.test(body.status)) query = query.eq('status', body.status);
  for (const [k, col] of [['regionId', 'region_id'], ['siteId', 'site_id'], ['campaignId', 'campaign_id'], ['cohortId', 'cohort_id'], ['agentUserId', 'agent_user_id']] as const) if (typeof body[k] === 'string' && UUID.test(body[k])) query = query.eq(col, body[k]);
  query = await teamFilter(ctx, desk.applicationId, query, body.teamId);
  if (typeof body.sector === 'string' && SECTORS.some(s => s.id === body.sector)) query = query.eq('sector', body.sector);
  if (body.abandoned === true) query = query.not('abandoned_at', 'is', null);
  if (body.duplicates === true) query = query.gt('duplicate_suspects', 0).is('duplicate_of', null);
  const text = str(body.q).replace(SEARCH, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (text) {
    const digits = text.replace(/\D/g, '');
    const like = `%${text}%`;
    query = digits.length >= 6 && digits.length === text.replace(/[\s-]/g, '').length
      ? query.like('phone_key', `%${digits.slice(-8)}%`)
      : query.or(['reference', 'first_name', 'last_name', 'usual_name', 'trade', 'commune', 'city'].map(c => `${c}.ilike.${like}`).join(','));
  }
  const { data, count, error } = await query.order('created_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  if (error) { console.error('desk census list', error.message); ctx.fail(500, 'INTERNAL_ERROR', 'Chargement impossible. Réessaie.'); }
  const scopeArgs = { _app: desk.applicationId, _region: m.scope.kind === 'REGION' ? m.scope.id : null, _site: m.scope.kind === 'SITE' ? m.scope.id : null, _agent: m.scope.kind === 'OWN' ? m.scope.userId : null };
  const [counts, people] = await Promise.all([db.rpc('desk_census_status_counts', scopeArgs), membersOf(ctx, desk)]);
  if (counts.error) { console.error('desk counts', counts.error.message); ctx.fail(500, 'INTERNAL_ERROR', 'Chargement impossible. Réessaie.'); }
  return { page, pageSize, total: count ?? 0, counters: Object.fromEntries(((counts.data ?? []) as Row[]).map(c => [c.status, Number(c.n)])), items: await (async () => { const rows = (data ?? []) as Row[]; const ex = await extrasFor(ctx, rows.map(r => r.id)); return rows.map(r => listItem(r, people.names, ctx.actor.id, ex.get(r.id))); })() };
}

/** Team filter: the census rows recorded by the team's current agents (a team is never an access scope). */
async function teamFilter(ctx: DeskCtx, app: string, query: any, teamId: unknown) {
  if (typeof teamId !== 'string' || !UUID.test(teamId)) return query;
  const agents = await ctx.q(ctx.db.from('desk_agents').select('user_id').eq('application_id', app).eq('team_id', teamId).limit(500)) as Row[];
  return query.in('agent_user_id', agents.length ? agents.map(a => String(a.user_id)) : [NONE]);
}

// ---------- Actions sur un recensement ----------
async function openDossier(ctx: DeskCtx, desk: AgencyDesk, r: Row, body: Row) {
  const { db, q, actor, audit } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (r.dossier_id) fail(409, 'INVALID_STATE', 'Le dossier est déjà ouvert.');
  const companyName = str(body.companyName);
  if (companyName.length < 2 || companyName.length > 120) fail(400, 'INVALID_INPUT', 'Écris le nom de l’entreprise (2 à 120 caractères).');
  const firstName = str(r.first_name) || str(body.firstName), lastName = str(r.last_name) || str(body.lastName);
  if (!firstName || !lastName || firstName.length > 60 || lastName.length > 60) fail(400, 'INVALID_INPUT', 'Écris le prénom et le nom de l’entrepreneur pour ouvrir le dossier.');
  let mandateAt = r.mandate_at as string | null;
  const patch: Row = { first_name: firstName, last_name: lastName, name_key: nameKey({ firstName, lastName, usualName: r.usual_name }) };
  if (!mandateAt) {
    if (body.mandate !== true) fail(400, 'INVALID_INPUT', 'Confirme que l’entrepreneur a signé son mandat sur papier : il te charge de faire les démarches pour lui.');
    if (str(body.mandateReference).length > 60) fail(400, 'INVALID_INPUT', 'Le numéro du mandat est trop long.');
    mandateAt = now(); Object.assign(patch, { mandate_at: mandateAt, mandate_reference: str(body.mandateReference) || null });
  }
  const id = crypto.randomUUID();
  await q(db.from('businesses').insert({
    id, name: companyName, legal_form: r.orientation_form, country: desk.country, activity: str(r.trade).slice(0, 400) || 'Activité à préciser', city: r.city, status: 'DRAFT',
    onboarding_channel: 'partner', referrer_partner_id: desk.headUserId, campaign_id: `guichet-${desk.applicationId}`, initial_intent: r.existing ? 'FORMALIZE_EXISTING' : 'NEW_ACTIVITY',
  }));
  await q(db.from('memberships').insert({ user_id: actor.id, business_id: id, role: 'OWNER' }));
  const dossier = await q(db.from('desk_dossiers').insert({ application_id: desk.applicationId, agent_user_id: actor.id, business_id: id, first_name: firstName, last_name: lastName, phone: r.phone, paper_mandate_confirmed_at: mandateAt }).select('id').single()) as Row;
  const rows = await q(db.from('desk_census').update({ ...patch, dossier_id: dossier.id }).eq('id', r.id).is('dossier_id', null).select('id')) as Row[];
  if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier vient d’être ouvert. Actualise.');
  await ensureCharges(ctx, desk.applicationId, r.id);
  await audit(id, 'BUSINESS_CREATED_DRAFT', id);
  await audit(id, 'DESK_DOSSIER_OPENED', dossier.id);
  await event(ctx, desk.applicationId, r.id, 'DOSSIER_OPENED', { note: `${companyName} · ${r.orientation_form}` });
  { const { syncBusinessFiscal } = await import('../fiscal.server'); await syncBusinessFiscal(db, { id, country: desk.country, legal_form: r.orientation_form }).catch(e => console.error('fiscal', e)); }
}

async function legalReview(ctx: InstCtx, desk: AgencyDesk, m: Member, r: Row, f: Row, body: Row) {
  const { db, q, actor, audit } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  need(ctx, m, 'legal.review', 'Seul un contrôleur juridique du guichet fait ce contrôle.');
  if (!inMyScope(m, r)) fail(403, 'FORBIDDEN', 'Ce dossier ne relève pas de ton périmètre.');
  if (r.agent_user_id === actor.id || r.created_by === actor.id) fail(403, 'FOUR_EYES', 'Tu as préparé ce dossier : un autre contrôleur juridique doit le vérifier.');
  const rec = f.recordRow as Row | null;
  if (!f.dossier || !rec || rec.status !== 'IN_REVIEW') fail(409, 'NOT_READY', 'Ce dossier n’attend pas de contrôle juridique.');
  const decision = body.decision;
  const note = str(body.note);
  if (note.length < 3 || note.length > 2000) fail(400, 'INVALID_INPUT', 'Écris ton compte rendu du contrôle (3 à 2 000 caractères).');
  const base = { ...rec.data, reviewNote: note, reviewedBy: actor.name, reviewedByOrganization: desk.organization, reviewedAt: now(), reviewType: 'AGENCY_LEGAL', reviewedRevision: rec.revision ?? 0, autoValidated: false };
  let status: 'APPROVED' | 'DRAFT';
  let data: Row;
  if (decision === 'APPROVED') {
    const c = body.checks ?? {};
    if (c.identity !== true || c.documents !== true || c.national !== true) fail(400, 'INVALID_INPUT', 'Coche les trois vérifications avant de valider.');
    const b = await q(db.from('businesses').select('*').eq('id', f.dossier.business_id).single());
    await ctx.checkDossier(toBusiness(b, 'OWNER'), toRecord(rec));
    status = 'APPROVED';
    // Legalis Africa keeps random spot-checks of the agency's legal control.
    data = { ...base, nationalValidation: true, spotCheck: crypto.getRandomValues(new Uint8Array(1))[0]! < 26 };
  } else if (decision === 'RETURNED') { status = 'DRAFT'; data = base; }
  else return fail(400, 'INVALID_INPUT', 'Choisis : valider ou renvoyer pour compléments.');
  const row = await q(db.from('records').update({ status, data, updated_at: now() }).eq('id', rec.id).eq('business_id', f.dossier.business_id).eq('status', 'IN_REVIEW').eq('revision', rec.revision).select('id').maybeSingle());
  if (!row) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
  await audit(f.dossier.business_id, status === 'APPROVED' ? 'DESK_LEGAL_REVIEW_APPROVED' : 'DESK_LEGAL_REVIEW_RETURNED', rec.id);
  await event(ctx, desk.applicationId, r.id, status === 'APPROVED' ? 'LEGAL_REVIEW_APPROVED' : 'LEGAL_REVIEW_RETURNED', { note });
  await notifyUsers(ctx.db, [r.agent_user_id], { businessId: f.dossier.business_id, title: status === 'APPROVED' ? 'Dossier validé par le contrôle juridique' : 'Dossier renvoyé pour compléments', body: `${r.reference} · ${note}`, dedupeKey: `desk-review:${rec.id}:${rec.revision}` }).catch(() => []);
}

async function censusAction(ctx: InstCtx, desk: AgencyDesk, m: Member, r: Row, action: string, body: Row) {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  await syncRows(ctx, desk.applicationId, [r], true);
  const facts = (await factsFor(ctx, [r])).get(r.id)!;
  const holder = r.agent_user_id === actor.id && deskCan(m.role, 'dossier.hold');
  const supervise = deskCan(m.role, 'dossier.assign') && inMyScope(m, r);
  const app = desk.applicationId;
  const flowAct = action as FlowAction;
  const check = (who: boolean) => {
    if (!who) fail(403, 'FORBIDDEN', 'Seul l’agent qui suit ce dossier peut faire cette action.');
    if (!flowActionAllowed(flowAct, r.status, Boolean(r.abandoned_at), r.orientation_path)) fail(409, 'INVALID_STATE', `Action impossible à l’étape « ${flowLabel(r.status)} ».`);
  };
  const update = async (patch: Row, name: string, note?: string | null) => {
    const rows = await q(db.from('desk_census').update(patch).eq('id', r.id).eq('status', r.status).select('id')) as Row[];
    if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
    await event(ctx, app, r.id, name, { note: note ?? null });
  };
  switch (action) {
    case 'diagnose': {
      check(holder);
      const s = body.situation as Situation;
      if (!SITUATIONS.some(x => x.id === s)) fail(400, 'INVALID_INPUT', 'Choisis la situation de l’activité.');
      const note = str(body.note);
      if (s !== r.proposed_situation && note.length < 5) fail(400, 'INVALID_INPUT', 'Explique en quelques mots pourquoi tu choisis une autre situation que celle proposée.');
      const patch: Row = { situation: s, situation_note: note || null, diagnosed_at: now(), diagnosed_by: actor.id };
      if (r.orientation_path && orientationError(s, r.orientation_path, r.orientation_form, r.country)) Object.assign(patch, { orientation_path: null, orientation_form: null, orientation_validated_at: null, orientation_validated_by: null });
      await update(patch, 'DIAGNOSED', `${SITUATIONS.find(x => x.id === s)!.label}${note ? ` · ${note}` : ''}`);
      break;
    }
    case 'orient': {
      check(holder);
      const err = orientationError(r.situation as Situation, body.path, body.form, r.country);
      if (err) fail(400, 'INVALID_INPUT', err);
      await update({ orientation_path: body.path, orientation_form: body.path === 'FORMALIZE' ? body.form : null, orientation_validated_at: now(), orientation_validated_by: actor.id }, 'ORIENTED', `${PATH_LABELS[body.path as keyof typeof PATH_LABELS]}${body.path === 'FORMALIZE' ? ` · ${body.form}` : ''}`);
      break;
    }
    case 'open': check(holder); await openDossier(ctx, desk, r, body); break;
    case 'instruction': check(holder); await update({ instruction_at: now() }, 'ADMIN_PROCESSING', str(body.note).slice(0, 2000) || null); break;
    case 'complement': {
      check(holder);
      const note = str(body.note);
      if (note.length < 5) fail(400, 'INVALID_INPUT', 'Écris ce que l’administration demande.');
      await update({ complement_requested_at: now(), complement_note: note.slice(0, 2000) }, 'COMPLEMENT_REQUESTED', note);
      break;
    }
    case 'complement-resolved': check(holder); await update({ complement_resolved_at: now() }, 'COMPLEMENT_SENT', str(body.note).slice(0, 2000) || null); break;
    case 'refusal': {
      check(holder);
      const note = str(body.note);
      if (note.length < 5) fail(400, 'INVALID_INPUT', 'Écris le motif du refus donné par l’administration.');
      const doc = typeof body.documentId === 'string' && UUID.test(body.documentId) && facts.dossier ? await q(db.from('documents').select('id').eq('id', body.documentId).eq('business_id', facts.dossier.business_id).maybeSingle()) as Row | null : null;
      if (!doc) fail(400, 'INVALID_INPUT', 'Ajoute le document de refus de l’administration (photo ou PDF).');
      await update({ refusal_at: now(), refusal_note: note.slice(0, 2000), refusal_document_id: doc.id }, 'OFFICIAL_REFUSAL_RECORDED', note);
      break;
    }
    case 'delivered':
      check(holder);
      if (body.informed !== true) fail(400, 'INVALID_INPUT', 'Confirme que l’entrepreneur a reçu ses documents et qu’il est informé.');
      await update({ delivered_at: now(), delivered_by: actor.id }, 'DOCUMENTS_DELIVERED', str(body.note).slice(0, 2000) || null);
      break;
    case 'followup':
      check(holder);
      await update({ followup_started_at: now() }, 'FOLLOWUP_STARTED', null);
      break;
    case 'followup-check': {
      if (!holder && !supervise) fail(403, 'FORBIDDEN', 'Seul l’agent qui suit ce dossier ou son responsable note un rendez-vous.');
      if (r.status !== 'ACCOMPAGNEMENT_ACTIF' || r.abandoned_at) fail(409, 'INVALID_STATE', 'L’accompagnement n’est pas en cours pour ce dossier.');
      const plan = followupPlan(r.followup_started_at, (await extrasFor(ctx, [r.id])).get(r.id)!.done, Date.now());
      const err = followupCheckError(body.step, plan, Date.now());
      if (err) fail(400, 'INVALID_INPUT', err);
      const note = str(body.note);
      if (note.length < 2 || note.length > 1500) fail(400, 'INVALID_INPUT', 'Écris en quelques mots ce qui a été vu avec l’entrepreneur.');
      await event(ctx, app, r.id, 'FOLLOWUP_DONE', { note: `${body.step}: ${note}` });
      break;
    }
    case 'abandon': {
      check(holder || supervise);
      if (!ABANDON_REASONS.some(a => a.id === body.reason)) fail(400, 'INVALID_INPUT', 'Choisis pourquoi le dossier s’arrête.');
      await update({ abandoned_at: now(), abandon_reason: body.reason }, 'ABANDONED', `${ABANDON_REASONS.find(a => a.id === body.reason)!.label}${str(body.note) ? ` · ${str(body.note)}` : ''}`);
      break;
    }
    case 'resume': check(holder || supervise); await update({ abandoned_at: null, abandon_reason: null }, 'RESUMED', str(body.note).slice(0, 2000) || null); break;
    case 'assign': {
      if (!supervise) fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas de confier ce dossier.');
      const people = await membersOf(ctx, desk);
      const found = people.active.find(p => p.userId === body.agentUserId);
      if (!found) fail(400, 'INVALID_INPUT', 'Choisis un agent actif du guichet.');
      const target = found!;
      if (target.userId === r.agent_user_id) fail(409, 'INVALID_STATE', 'Ce dossier est déjà suivi par cette personne.');
      const unit = target.unitId ? await loadUnit(ctx, app, target.unitId) : null;
      if (!canReceive({ role: target.role, unit }, { regionId: r.region_id, siteId: r.site_id })) fail(409, 'INVALID_STATE', 'Cette personne ne peut pas suivre ce dossier (rôle ou périmètre différent).');
      if (facts.dossier?.claimed_at) fail(409, 'INVALID_STATE', 'Cette entreprise est déjà remise à son entrepreneur.');
      const rows = await q(db.from('desk_census').update({ agent_user_id: target.userId }).eq('id', r.id).eq('agent_user_id', r.agent_user_id).select('id')) as Row[];
      if (!rows.length) fail(409, 'CONCURRENT_UPDATE', 'Ce dossier a changé. Actualise avant de réessayer.');
      if (facts.dossier) {
        const bid = facts.dossier.business_id;
        await q(db.from('memberships').upsert({ user_id: target.userId, business_id: bid, role: 'OWNER' }, { onConflict: 'user_id,business_id' }));
        await q(db.from('memberships').delete().eq('user_id', facts.dossier.agent_user_id).eq('business_id', bid));
        await q(db.from('desk_dossiers').update({ agent_user_id: target.userId }).eq('id', facts.dossier.id));
        await ctx.audit(bid, 'DESK_DOSSIER_REASSIGNED', facts.dossier.id);
      }
      await event(ctx, app, r.id, 'ASSIGNED', { note: `${people.names.get(r.agent_user_id) ?? 'Agent'} → ${target.name}` });
      await notifyUsers(db, [target.userId], { title: 'Nouveau dossier à suivre', body: `${r.reference} · ${displayName(r)} t’est confié.`, dedupeKey: `desk-assign:${r.id}:${target.userId}` }).catch(() => []);
      break;
    }
    case 'legal-review': await legalReview(ctx, desk, m, r, facts, body); break;
    case 'pay': {
      need(ctx, m, 'payment.record', 'Ton rôle ne permet pas d’enregistrer un paiement.');
      if (!inMyScope(m, r)) fail(403, 'FORBIDDEN', 'Ce dossier ne relève pas de ton périmètre.');
      const charge = facts.charges.find((c: Row) => c.id === body.chargeId);
      if (!charge || charge.payer !== 'ENTREPRENEUR') fail(404, 'NOT_FOUND', 'Frais introuvable dans ce dossier.');
      if (charge.status !== 'DUE') fail(409, 'ALREADY_PAID', 'Ce frais est déjà réglé : il ne peut pas être payé deux fois.');
      const err = deskReceiptError(body.receiptReference);
      if (err) fail(400, 'INVALID_INPUT', err);
      const rows = await q(db.from('desk_charges').update({ status: 'PAID', paid_at: now(), receipt_reference: str(body.receiptReference), recorded_by: actor.id }).eq('id', charge.id).eq('status', 'DUE').select('id')) as Row[];
      if (!rows.length) fail(409, 'ALREADY_PAID', 'Ce frais vient d’être réglé : il ne peut pas être payé deux fois.');
      if (facts.dossier) await ctx.audit(facts.dossier.business_id, 'DESK_PAYMENT_RECORDED', charge.id);
      await event(ctx, app, r.id, 'PAYMENT_RECORDED', { note: `${FEE_LABELS[charge.fee_type as keyof typeof FEE_LABELS]} · ${charge.amount} · reçu ${str(body.receiptReference)}` });
      break;
    }
    case 'duplicate': {
      if (!holder && !supervise) fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas cette action.');
      const ref = str(body.reference).toUpperCase();
      const other = await q(db.from('desk_census').select('id, duplicate_of').eq('application_id', app).eq('reference', ref).maybeSingle()) as Row | null;
      if (!other || other.id === r.id) fail(404, 'NOT_FOUND', 'Référence introuvable dans ton guichet.');
      if (other.duplicate_of) fail(409, 'INVALID_STATE', 'Ce recensement est lui-même marqué comme doublon.');
      if (r.dossier_id) fail(409, 'INVALID_STATE', 'Un dossier est déjà ouvert : il ne peut plus être marqué comme doublon.');
      await q(db.from('desk_census').update({ duplicate_of: other.id }).eq('id', r.id).is('duplicate_of', null));
      await event(ctx, app, r.id, 'MARKED_DUPLICATE', { note: `Doublon de ${ref} (rien n’est fusionné ni effacé).` });
      break;
    }
    case 'not-duplicate': {
      if (!holder && !supervise) fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas cette action.');
      await q(db.from('desk_census').update({ duplicate_suspects: 0, duplicate_of: null }).eq('id', r.id));
      await event(ctx, app, r.id, 'DUPLICATE_CLEARED', { note: str(body.note).slice(0, 2000) || null });
      break;
    }
    default: fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  }
  const fresh = await loadCensus(ctx, desk, r.id);
  await syncRows(ctx, app, [fresh], false);
  return detail(ctx, desk, m, fresh);
}

// ---------- Contrôle juridique : lecture du dossier ----------
const REVIEW_FIELDS = ['companyName', 'legalForm', 'manager', 'contact', 'activity', 'address', 'city', 'capital', 'idDocumentType', 'idNumber', 'idSurname', 'idGivenNames', 'idBirthDate', 'idExpiryDate', 'idNationality', 'contributionType', 'domiciliationMonths'];
async function reviewView(ctx: DeskCtx, desk: AgencyDesk, m: Member, r: Row, parts: string[]) {
  const { db, q } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const holder = r.agent_user_id === ctx.actor.id;
  if (!holder && !(deskCan(m.role, 'legal.review') && inMyScope(m, r))) fail(403, 'FORBIDDEN', 'Réservé au contrôle juridique et à l’agent du dossier.');
  const f = (await factsFor(ctx, [r])).get(r.id)!;
  if (!f.dossier) fail(409, 'NOT_READY', 'Aucun dossier ouvert.');
  const bid = f.dossier.business_id;
  if (parts[4] === 'documents' && parts[5]) {
    const doc = await q(db.from('documents').select('*').eq('id', parts[5]).eq('business_id', bid).maybeSingle()) as Row | null;
    if (!doc) fail(404, 'NOT_FOUND', 'Document introuvable dans ce dossier.');
    const dl = await db.storage.from('documents').download(doc.storage_path);
    if (dl.error || !dl.data) fail(500, 'INTERNAL_ERROR', 'Le document n’est pas disponible.');
    const bytes = new Uint8Array(await dl.data!.arrayBuffer());
    if ((await ctx.sha(bytes)) !== doc.checksum) fail(500, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du document a échoué.');
    await ctx.audit(bid, 'DOCUMENT_REVIEWED_BY_DESK', doc.id);
    return { name: doc.name, mimeType: doc.mime_type, contentBase64: b64encode(bytes) };
  }
  const [b, docs] = await Promise.all([q(db.from('businesses').select('*').eq('id', bid).single()), q(db.from('documents').select('*').eq('business_id', bid).order('created_at', { ascending: false }).limit(200)) as Promise<Row[]>]);
  const rec = f.recordRow;
  const fields = Object.fromEntries(REVIEW_FIELDS.map(k => [k, rec?.data?.[k] ?? null]));
  // Automatic check (separate from the human legal control and from any official decision).
  const automatic = rec ? dossierChecks(toBusiness(b, 'OWNER'), toRecord(rec), docs.map(toDoc)).map(c => ({ label: c.label, ok: c.ok })) : [];
  return { recordStatus: rec?.status ?? null, fields, idDocumentId: rec?.data?.idDocumentId ?? null, automatic, documents: docs.map(d => ({ id: d.id, name: d.name, category: d.category, createdAt: d.created_at })) };
}

// ---------- Tableau de bord et exports ----------
async function scopedRows(ctx: DeskCtx, desk: AgencyDesk, m: Member, body: Row, select: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    let query = scopeQuery(ctx.db.from('desk_census').select(select).eq('application_id', desk.applicationId), m.scope);
    for (const [k, col] of [['regionId', 'region_id'], ['siteId', 'site_id'], ['campaignId', 'campaign_id'], ['cohortId', 'cohort_id']] as const) if (typeof body[k] === 'string' && UUID.test(body[k])) query = query.eq(col, body[k]);
    query = await teamFilter(ctx, desk.applicationId, query, body.teamId);
    const page = await ctx.q(query.order('created_at').range(from, from + 999)) as Row[];
    out.push(...page);
    if (page.length < 1000) break;
  }
  return out;
}
async function scopedCharges(ctx: DeskCtx, desk: AgencyDesk, ids: Set<string>): Promise<StatCharge[]> {
  const out: StatCharge[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const page = await ctx.q(ctx.db.from('desk_charges').select('census_id, payer, amount, status').eq('application_id', desk.applicationId).order('created_at').range(from, from + 999)) as Row[];
    for (const c of page) if (ids.has(c.census_id)) out.push({ payer: c.payer, amount: c.amount, status: c.status });
    if (page.length < 1000) break;
  }
  return out;
}
const STAT_COLUMNS = 'id, status, status_at, created_at, region_id, site_id, campaign_id, cohort_id, sector, agent_user_id, abandoned_at, abandon_reason, duplicate_of, duplicate_suspects, situation, proposed_situation, orientation_path, milestones, followup_started_at';
const toStat = (teams: Map<string, string>) => (r: Row): StatRow => ({ status: r.status, statusAt: r.status_at, createdAt: r.created_at, regionId: r.region_id, siteId: r.site_id, campaignId: r.campaign_id, cohortId: r.cohort_id ?? null, teamId: teams.get(r.agent_user_id) ?? null, sector: r.sector, agentUserId: r.agent_user_id, abandonedAt: r.abandoned_at, abandonReason: r.abandon_reason, duplicateOf: r.duplicate_of, duplicateSuspects: r.duplicate_suspects, situation: r.situation, proposedSituation: r.proposed_situation, path: r.orientation_path, milestones: r.milestones ?? {}, followupStartedAt: r.followup_started_at });

async function stats(ctx: DeskCtx, desk: AgencyDesk, m: Member, body: Row) {
  need(ctx, m, 'stats.view', 'Le tableau de bord est réservé aux responsables, au contrôle, aux finances et à l’audit.');
  await syncPending(ctx, desk.applicationId);
  const rows = await scopedRows(ctx, desk, m, body, STAT_COLUMNS);
  const [charges, units, people] = await Promise.all([scopedCharges(ctx, desk, new Set(rows.map(r => r.id))), loadUnits(ctx, desk.applicationId), membersOf(ctx, desk)]);
  const k = deskIndicators(rows.map(toStat(people.teams)), charges, Date.now());
  return { indicators: k, names: { units: Object.fromEntries(units.map(u => [u.id, u.name])), agents: Object.fromEntries(people.names) }, generatedAt: now() };
}

async function exportCsv(ctx: DeskCtx, desk: AgencyDesk, m: Member, body: Row) {
  need(ctx, m, 'export', 'Ton rôle ne permet pas d’exporter.');
  const [units, people] = await Promise.all([loadUnits(ctx, desk.applicationId), membersOf(ctx, desk)]);
  const unitName = new Map(units.map(u => [u.id, u.name]));
  const day = now().slice(0, 10);
  if (body.kind === 'stats') {
    const rows = await scopedRows(ctx, desk, m, body, STAT_COLUMNS);
    const k = deskIndicators(rows.map(toStat(people.teams)), await scopedCharges(ctx, desk, new Set(rows.map(r => r.id))), Date.now());
    const names = (kind: string, id: string) => kind === 'agent' ? people.names.get(id) ?? 'Agent' : unitName.get(id) ?? id;
    return { name: `guichet-indicateurs-${day}.csv`, csv: toCsv(['Indicateur', 'Valeur'], indicatorRows(k, names)) };
  }
  // Dossier list without phone numbers or ID numbers (only what the follow-up needs).
  const rows = await scopedRows(ctx, desk, m, body, 'reference, created_at, first_name, last_name, usual_name, commune, city, sector, trade, situation, proposed_situation, orientation_path, orientation_form, status, status_at, agent_user_id, region_id, site_id, campaign_id, cohort_id, abandoned_at, abandon_reason, duplicate_of');
  const sector = (id: string) => SECTORS.find(s => s.id === id)?.label ?? id;
  return {
    name: `guichet-dossiers-${day}.csv`,
    csv: toCsv(['Référence', 'Recensé le', 'Entrepreneur', 'Commune', 'Ville', 'Secteur', 'Activité', 'Situation', 'Parcours', 'Forme', 'Étape', 'Depuis le', 'Agent', 'Équipe', 'Région', 'Site', 'Campagne', 'Groupe', 'Abandon', 'Doublon'],
      rows.map(r => [r.reference, r.created_at.slice(0, 10), displayName(r), r.commune, r.city, sector(r.sector), r.trade, SITUATIONS.find(s => s.id === (r.situation ?? r.proposed_situation))?.label ?? '', r.orientation_path ? PATH_LABELS[r.orientation_path as keyof typeof PATH_LABELS] : '', r.orientation_form ?? '', flowLabel(r.status), String(r.status_at).slice(0, 10), people.names.get(r.agent_user_id) ?? '', unitName.get(people.teams.get(r.agent_user_id) ?? '') ?? '', unitName.get(r.region_id) ?? '', unitName.get(r.site_id) ?? '', unitName.get(r.campaign_id) ?? '', unitName.get(r.cohort_id) ?? '', r.abandon_reason ? ABANDON_REASONS.find(a => a.id === r.abandon_reason)?.label ?? '' : '', r.duplicate_of ? 'oui' : ''])),
  };
}

// ---------- Unités ----------
async function unitsApi(ctx: DeskCtx, desk: AgencyDesk, m: Member, method: string, parts: string[], body: Row) {
  const { db, q } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (method === 'GET') return loadUnits(ctx, desk.applicationId);
  const app = desk.applicationId;
  const permit = async (kind: string, parentId: string | null) => {
    if (kind !== 'CAMPAIGN' && kind !== 'COHORT') return need(ctx, m, 'units.manage', 'Seule la direction nationale crée les régions, les sites et les équipes.');
    need(ctx, m, 'campaigns.manage', 'Ton rôle ne permet pas de gérer les campagnes.');
    if (m.role === 'REGIONAL_MANAGER') {
      // A beneficiary group follows its campaign: the regional manager acts only on campaigns of their region.
      let parent = parentId ? await loadUnit(ctx, app, parentId) : null;
      if (kind === 'COHORT') parent = parent?.parentId ? await loadUnit(ctx, app, parent.parentId) : null;
      const regionOk = parent && (parent.id === m.unit?.id || parent.parentId === m.unit?.id);
      if (!regionOk) fail(403, 'FORBIDDEN', 'Rattache la campagne à ta région ou à un de ses sites.');
    }
  };
  const details = (kind: string): CampaignDetails => {
    if (kind !== 'CAMPAIGN') return {};
    const d = (body.details ?? {}) as Row;
    const out: CampaignDetails = { territory: str(d.territory), lead: str(d.lead), partner: str(d.partner), funding: str(d.funding), eligibility: str(d.eligibility), ...(str(d.startOn) ? { startOn: str(d.startOn) } : {}), ...(str(d.endOn) ? { endOn: str(d.endOn) } : {}), ...(d.target === undefined || d.target === '' ? {} : { target: Number(d.target) }) };
    if (d.aid !== undefined) { const aid = parseAidPolicy(d.aid); if (aid && aid.mode !== 'NONE') out.aid = aid; };
    const err = campaignDetailsError(out);
    if (err) fail(400, 'INVALID_INPUT', err);
    return out;
  };
  if (method === 'POST' && !parts[2]) {
    const parent = body.parentId ? await loadUnit(ctx, app, body.parentId) : null;
    if (body.parentId && !parent) fail(400, 'INVALID_INPUT', 'Rattachement introuvable.');
    const err = unitError({ kind: body.kind, name: body.name, parent });
    if (err) fail(400, 'INVALID_INPUT', err);
    await permit(body.kind, parent?.id ?? null);
    const { data, error } = await db.from('desk_units').insert({ application_id: app, kind: body.kind, parent_id: parent?.id ?? null, name: str(body.name), details: details(body.kind), created_by: ctx.actor.id }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'INVALID_STATE', 'Ce nom existe déjà.'); console.error('desk unit', error.message); fail(500, 'INTERNAL_ERROR', 'Enregistrement impossible.'); }
    return toUnit(data);
  }
  if (method === 'POST' && parts[2]) {
    const found = await loadUnit(ctx, app, parts[2]);
    if (!found) fail(404, 'NOT_FOUND', 'Unité introuvable.');
    const unit = found!;
    await permit(unit.kind, unit.kind === 'CAMPAIGN' || unit.kind === 'COHORT' ? unit.parentId : null);
    const patch: Row = {};
    if (body.name !== undefined) { const n = str(body.name); if (n.length < 2 || n.length > 120) fail(400, 'INVALID_INPUT', 'Écris un nom de 2 à 120 caractères.'); patch.name = n; }
    if (typeof body.active === 'boolean') patch.active = body.active;
    if (body.details !== undefined) patch.details = details(unit.kind);
    const { data, error } = await db.from('desk_units').update(patch).eq('id', unit.id).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'INVALID_STATE', 'Ce nom existe déjà.'); fail(500, 'INTERNAL_ERROR', 'Enregistrement impossible.'); }
    return toUnit(data);
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

// ---------- Grilles de frais (côté guichet) ----------
const toTariff = (t: Row) => ({ id: t.id, version: t.version, mode: t.mode, lines: t.lines, note: t.note, status: t.status, proposedAt: t.proposed_at, decidedAt: t.decided_at, decisionNote: t.decision_note });
async function tariffsApi(ctx: DeskCtx, desk: AgencyDesk, m: Member, method: string, parts: string[], body: Row) {
  const { db, q } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const app = desk.applicationId;
  if (method === 'GET') {
    const rows = await q(db.from('desk_tariffs').select('*').eq('application_id', app).order('version', { ascending: false }).limit(50)) as Row[];
    const approved = rows.find(r => r.status === 'APPROVED');
    return { effective: approved ? { mode: approved.mode, lines: approved.lines, version: approved.version } : { ...defaultTariff(), version: null }, items: rows.map(toTariff), canPropose: m.isHead };
  }
  if (!m.isHead) fail(403, 'FORBIDDEN', 'Seul le responsable qui a signé la convention propose une grille de frais.');
  if (method === 'POST' && !parts[2]) {
    const t = { mode: body.mode, lines: Array.isArray(body.lines) ? body.lines.map((l: Row) => ({ type: l?.type, amount: Number(l?.amount), agency: Number(l?.agency ?? 0), waived: Number(l?.waived ?? 0) })) : body.lines };
    const err = tariffError(t);
    if (err) fail(400, 'INVALID_INPUT', err);
    const note = str(body.note);
    if (note.length > 2000) fail(400, 'INVALID_INPUT', 'La note est trop longue.');
    const last = await q(db.from('desk_tariffs').select('version').eq('application_id', app).order('version', { ascending: false }).limit(1)) as Row[];
    const { data, error } = await db.from('desk_tariffs').insert({ application_id: app, version: (last[0]?.version ?? 0) + 1, mode: t.mode, lines: t.lines, note: note || null, proposed_by: ctx.actor.id }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'INVALID_STATE', 'Une proposition attend déjà la validation de Legalis Africa. Retire-la avant d’en faire une autre.'); fail(500, 'INTERNAL_ERROR', 'Enregistrement impossible.'); }
    const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[];
    await notifyUsers(db, admins.map(a => String(a.user_id)), { title: 'Grille de frais à valider', body: `${desk.organization} (${desk.country}) propose une grille de frais pour son guichet.`, dedupeKey: `desk-tariff:${data.id}` }).catch(() => []);
    return toTariff(data);
  }
  if (method === 'POST' && parts[2] && parts[3] === 'withdraw') {
    const rows = await q(db.from('desk_tariffs').update({ status: 'WITHDRAWN' }).eq('id', parts[2]).eq('application_id', app).eq('status', 'PROPOSED').select('id')) as Row[];
    if (!rows.length) fail(409, 'INVALID_STATE', 'Cette proposition n’est plus en attente.');
    return { ok: true };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

// ---------- Import de fichiers (par lots, rejouables, annulables) ----------
const IMPORTERS: InstitutionRole[] = ['NATIONAL_ADMIN', 'REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR'];
const toImport = (r: Row, created: number) => ({ id: r.id, fileName: r.file_name, total: r.total, created, status: r.status, campaignId: r.campaign_id, cohortId: r.cohort_id ?? null, createdAt: r.created_at, finishedAt: r.finished_at, cancelledAt: r.cancelled_at, mine: false });
async function importsApi(ctx: InstCtx, desk: AgencyDesk, m: Member, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (!IMPORTERS.includes(m.role)) fail(403, 'FORBIDDEN', 'L’import de fichiers est réservé aux responsables et superviseurs.');
  const app = desk.applicationId;
  const countFor = async (id: string) => { const r = await db.from('desk_census').select('id', { count: 'exact', head: true }).eq('import_id', id); if (r.error) fail(500, 'INTERNAL_ERROR', 'Chargement impossible.'); return r.count ?? 0; };
  if (method === 'GET' && !parts[2]) {
    let query = db.from('desk_imports').select('*').eq('application_id', app).order('created_at', { ascending: false }).limit(50);
    if (m.scope.kind !== 'ALL') query = query.eq('created_by', actor.id);
    const rows = await q(query) as Row[];
    return Promise.all(rows.map(async r => ({ ...toImport(r, await countFor(r.id)), mine: r.created_by === actor.id })));
  }
  if (method === 'POST' && !parts[2]) {
    if (body.informed !== true) fail(400, 'INVALID_INPUT', 'Confirme que chaque personne du fichier a été informée avant d’être notée.');
    const fileName = str(body.fileName).slice(0, 200), total = Math.floor(Number(body.total));
    if (!fileName) fail(400, 'INVALID_INPUT', 'Nom de fichier manquant.');
    if (!(total >= 1 && total <= 10_000)) fail(400, 'INVALID_INPUT', 'Un import contient de 1 à 10 000 lignes.');
    let campaignId: string | null = null;
    if (body.campaignId) { const c = await loadUnit(ctx, app, body.campaignId); if (!c || c.kind !== 'CAMPAIGN' || !c.active) fail(400, 'INVALID_INPUT', 'Cette campagne n’existe pas ou est terminée.'); campaignId = c!.id; }
    let cohortId: string | null = null;
    if (body.cohortId) {
      const g = await loadUnit(ctx, app, body.cohortId);
      const gErr = cohortError(g, campaignId);
      if (gErr) fail(400, 'INVALID_INPUT', gErr);
      if (!campaignId) { const c = await loadUnit(ctx, app, g!.parentId); if (!c || c.kind !== 'CAMPAIGN' || !c.active) fail(400, 'INVALID_INPUT', 'La campagne de ce groupe est terminée.'); campaignId = c!.id; }
      cohortId = g!.id;
    }
    const row = await q(db.from('desk_imports').insert({ application_id: app, created_by: actor.id, file_name: fileName, campaign_id: campaignId, cohort_id: cohortId, total, informed_confirmed_at: now() }).select('*').single()) as Row;
    return { ...toImport(row, 0), mine: true };
  }
  if (!UUID.test(String(parts[2]))) fail(400, 'INVALID_INPUT', 'Import invalide.');
  const imp = await q(db.from('desk_imports').select('*').eq('id', parts[2]).eq('application_id', app).maybeSingle()) as Row | null;
  if (!imp) fail(404, 'NOT_FOUND', 'Import introuvable.');
  const owner = imp.created_by === actor.id;
  if (method === 'POST' && parts[3] === 'rows') {
    if (!owner) fail(403, 'FORBIDDEN', 'Seule la personne qui a lancé l’import envoie ses lignes.');
    if (imp.status !== 'OPEN') fail(409, 'INVALID_STATE', 'Cet import est terminé ou annulé.');
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 51) : [];
    if (!rows.length || rows.length > 50) fail(400, 'INVALID_INPUT', 'Envoie de 1 à 50 lignes à la fois.');
    const people = await membersOf(ctx, desk);
    const results: { line: number; outcome: 'CREATED' | 'ALREADY' | 'DUPLICATE' | 'ERROR'; reference?: string; reason?: string }[] = [];
    for (const r of rows as Row[]) {
      const line = Math.floor(Number(r?.line));
      if (!(line >= 2 && line <= 10_001)) { results.push({ line: Number(r?.line) || 0, outcome: 'ERROR', reason: 'Numéro de ligne invalide.' }); continue; }
      const data = (r?.data && typeof r.data === 'object' ? r.data : {}) as Row;
      try {
        const out = await createCensus(ctx, desk, m, { ...data, channel: 'CAMPAIGN', infoGiven: true, mandate: false, campaignId: imp.campaign_id ?? undefined, cohortId: imp.cohort_id ?? undefined, clientRequestId: `imp_${String(imp.id).replace(/-/g, '')}_${line}`, confirmNotDuplicate: false }, { importId: imp.id, people });
        if (out.created) results.push({ line, outcome: out.replayed ? 'ALREADY' : 'CREATED', reference: out.created.reference });
        else results.push({ line, outcome: 'DUPLICATE', reason: `Doublon possible : ${out.duplicates.map(d => d.reference).join(', ')}` });
      } catch (e) { results.push({ line, outcome: 'ERROR', reason: e instanceof Error ? e.message : 'Ligne refusée.' }); }
    }
    return { results, created: await countFor(imp.id) };
  }
  if (method === 'POST' && parts[3] === 'finish') {
    if (!owner) fail(403, 'FORBIDDEN', 'Seule la personne qui a lancé l’import le termine.');
    const done = await q(db.from('desk_imports').update({ status: 'DONE', finished_at: now() }).eq('id', imp.id).eq('status', 'OPEN').select('*')) as Row[];
    if (!done.length) fail(409, 'INVALID_STATE', 'Cet import est déjà terminé ou annulé.');
    return toImport(done[0], await countFor(imp.id));
  }
  if (method === 'POST' && parts[3] === 'cancel') {
    if (!owner && !m.isHead && m.role !== 'NATIONAL_ADMIN') fail(403, 'FORBIDDEN', 'Seule la personne qui a lancé l’import ou la direction l’annule.');
    if (imp.status === 'CANCELLED') fail(409, 'INVALID_STATE', 'Cet import est déjà annulé.');
    const rows = await q(db.from('desk_imports').update({ status: 'CANCELLED', cancelled_at: now(), cancelled_by: actor.id }).eq('id', imp.id).neq('status', 'CANCELLED').select('id')) as Row[];
    if (!rows.length) fail(409, 'INVALID_STATE', 'Cet import est déjà annulé.');
    // Entrepreneurs already in a creation dossier are kept; the others are stopped (never deleted), with a journal line.
    const stopped = await q(db.from('desk_census').update({ abandoned_at: now(), abandon_reason: 'OTHER' }).eq('import_id', imp.id).is('dossier_id', null).is('abandoned_at', null).select('id')) as Row[];
    for (const c of stopped) await event(ctx, app, c.id, 'IMPORT_CANCELLED', { note: `Import « ${imp.file_name} » annulé` });
    const kept = (await countFor(imp.id)) - stopped.length;
    return { stopped: stopped.length, kept };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Routes /v2/desk/{profile,units,members,census,stats,export,tariffs,imports,aid,sharing}. */
export async function institutionApi(ctx: InstCtx, desk: AgencyDesk, method: string, parts: string[], body: Row): Promise<unknown> {
  const m = await memberOf(ctx, desk);
  const area = parts[1];
  if (area === 'profile' && method === 'GET') return { role: m.role, roleLabel: ROLE_LABELS[m.role], isHead: m.isHead, unit: m.unit, actions: deskActions(m.role), scope: m.scope.kind, desk: { organization: desk.organization, country: desk.country, profession: desk.profession, name: desk.name } };
  if (area === 'units') return unitsApi(ctx, desk, m, method, parts, body);
  if (area === 'members' && method === 'GET') {
    if (!deskCan(m.role, 'dossier.assign') && !deskCan(m.role, 'stats.view')) ctx.fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas de voir l’équipe.');
    return (await membersOf(ctx, desk)).active.map(p => ({ ...p, roleLabel: ROLE_LABELS[p.role], canHold: deskCan(p.role, 'dossier.hold') }));
  }
  if (area === 'stats' && method === 'GET') return stats(ctx, desk, m, body);
  if (area === 'export' && method === 'GET') return exportCsv(ctx, desk, m, body);
  if (area === 'tariffs') return tariffsApi(ctx, desk, m, method, parts, body);
  if (area === 'imports') return importsApi(ctx, desk, m, method, parts, body);
  if (area === 'sharing') return sharingApi(ctx, desk, m, method, parts, body);
  if (area === 'aid' && method === 'GET') {
    if (!deskCan(m.role, 'campaigns.manage') && !deskCan(m.role, 'stats.view')) ctx.fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas de voir l’aide des campagnes.');
    return aidUsageApi(ctx, desk.applicationId);
  }
  if (area !== 'census') return ctx.fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
  if (method === 'GET' && !parts[2]) return listCensus(ctx, desk, m, body);
  if (method === 'POST' && !parts[2]) return createCensus(ctx, desk, m, body);
  const r = await loadCensus(ctx, desk, parts[2]);
  const canSee = inMyScope(m, r) || r.agent_user_id === ctx.actor.id;
  if (!canSee) ctx.fail(404, 'NOT_FOUND', 'Recensement introuvable dans ton périmètre.');
  if (method === 'GET' && !parts[3]) { await syncRows(ctx, desk.applicationId, [r], true); return detail(ctx, desk, m, r); }
  if (method === 'GET' && parts[3] === 'review') return reviewView(ctx, desk, m, r, parts);
  if (method === 'POST' && parts[3] === 'sharing') { await sharingConsentApi(ctx, desk, r, sharingRights(ctx, m, r), body); return detail(ctx, desk, m, await loadCensus(ctx, desk, r.id)); }
  if (method === 'POST' && parts[3] === 'aid') { await aidStepApi(ctx, desk.applicationId, r, aidRights(ctx, m, r), body); return detail(ctx, desk, m, await loadCensus(ctx, desk, r.id)); }
  if (method === 'POST' && parts[3]) return censusAction(ctx, desk, m, r, parts[3], body);
  return ctx.fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

/** Census rows still open for an agent (reassigned with their dossiers when access is removed). */
export async function reassignCensus(ctx: DeskCtx, app: string, fromUser: string, toUser: string): Promise<number> {
  const rows = await readPages((a, b) => ctx.q(ctx.db.from('desk_census').select('id, dossier_id').eq('application_id', app).eq('agent_user_id', fromUser).order('id').range(a, b)) as Promise<Row[]>);
  if (!rows.length) return 0;
  const claimed = new Set(((rows.some(r => r.dossier_id) ? await ctx.q(ctx.db.from('desk_dossiers').select('id').in('id', rows.filter(r => r.dossier_id).map(r => r.dossier_id)).not('claimed_at', 'is', null)) : []) as Row[]).map(d => d.id));
  const open = rows.filter(r => !r.dossier_id || !claimed.has(r.dossier_id));
  for (const r of open) {
    await ctx.q(ctx.db.from('desk_census').update({ agent_user_id: toUser }).eq('id', r.id).eq('agent_user_id', fromUser));
    await event(ctx, app, r.id, 'ASSIGNED', { note: 'Accès de l’agent retiré : dossier confié par le responsable.' });
  }
  return open.length;
}
/** True when this person still holds open census rows (a role that cannot hold dossiers is then refused). */
export async function holdsOpenCensus(ctx: DeskCtx, app: string, userId: string): Promise<boolean> {
  const rows = await ctx.q(ctx.db.from('desk_census').select('id').eq('application_id', app).eq('agent_user_id', userId).is('delivered_at', null).is('abandoned_at', null).limit(1)) as Row[];
  return rows.length > 0;
}
/** Deposit gate for desk dossiers: the entrepreneur's own share is paid (a convention may cover it). */
export async function deskChargesGate(ctx: DeskCtx, businessId: string) {
  const d = await ctx.q(ctx.db.from('desk_dossiers').select('id').eq('business_id', businessId).maybeSingle()) as Row | null;
  if (!d) return;
  const c = await ctx.q(ctx.db.from('desk_census').select('id').eq('dossier_id', d.id).maybeSingle()) as Row | null;
  if (!c) return;
  const charges = await ctx.q(ctx.db.from('desk_charges').select('payer, amount, status').eq('census_id', c.id)) as Row[];
  if (!charges.length) ctx.fail(409, 'DESK_CHARGES_MISSING', 'Dossier du guichet : ouvre-le dans le guichet pour établir ses frais avant le dépôt.');
  if (entrepreneurDue(charges as ChargeRow[]) > 0) ctx.fail(409, 'DESK_PAYMENT_REQUIRED', 'Dossier du guichet : la part de l’entrepreneur doit être payée (reçu enregistré) avant le dépôt.');
}

// ---------- Back-office Legalis Africa (administrateurs globaux) ----------
export async function adminDeskApi(ctx: DeskCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (parts[1] === 'desk-sharing') { const { adminSharingApi } = await import('./sharing.server'); return adminSharingApi(ctx, method, parts, body); }
  if (parts[1] === 'desk-tariffs' && method === 'GET') {
    const [tariffs, apps, due] = await Promise.all([
      q(db.from('desk_tariffs').select('*').in('status', ['PROPOSED', 'APPROVED']).order('proposed_at', { ascending: false }).limit(200)) as Promise<Row[]>,
      q(db.from('partner_applications').select('id, organization, country, profession, status').in('profession', ['gude_pme', 'cepici', 'agence_pme']).limit(500)) as Promise<Row[]>,
      q(db.from('desk_charges').select('application_id, amount, status').eq('payer', 'AGENCY').limit(100_000)) as Promise<Row[]>,
    ]);
    const appName = new Map(apps.map(a => [a.id, a]));
    const settle = new Map<string, { due: number; dueCount: number; paid: number }>();
    for (const c of due) { const s = settle.get(c.application_id) ?? { due: 0, dueCount: 0, paid: 0 }; if (c.status === 'DUE') { s.due += c.amount; s.dueCount++; } else if (c.status === 'PAID') s.paid += c.amount; settle.set(c.application_id, s); }
    return {
      tariffs: tariffs.map(t => ({ ...toTariff(t), applicationId: t.application_id, organization: appName.get(t.application_id)?.organization ?? '', country: appName.get(t.application_id)?.country ?? '' })),
      settlements: [...settle.entries()].map(([id, s]) => ({ applicationId: id, organization: appName.get(id)?.organization ?? '', country: appName.get(id)?.country ?? '', ...s })),
    };
  }
  if (parts[1] === 'desk-tariffs' && parts[2] && parts[3] === 'decide' && method === 'POST') {
    const note = str(body.note);
    if (note.length < 2 || note.length > 2000) fail(400, 'INVALID_INPUT', 'Écris le motif de ta décision.');
    const t = await q(db.from('desk_tariffs').select('*').eq('id', parts[2]).maybeSingle()) as Row | null;
    if (!t || t.status !== 'PROPOSED') fail(409, 'INVALID_STATE', 'Cette proposition n’est plus en attente.');
    if (body.decision === 'APPROVED') {
      const err = tariffError({ mode: t.mode, lines: t.lines });
      if (err) fail(409, 'INVALID_STATE', err);
      const r = await db.rpc('approve_desk_tariff', { _id: t.id, _admin: actor.id, _note: note });
      if (r.error || r.data !== true) fail(409, 'INVALID_STATE', 'Validation impossible : la proposition a changé.');
    } else if (body.decision === 'REJECTED') {
      const rows = await q(db.from('desk_tariffs').update({ status: 'REJECTED', decided_by: actor.id, decided_at: now(), decision_note: note }).eq('id', t.id).eq('status', 'PROPOSED').select('id')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'Cette proposition n’est plus en attente.');
    } else fail(400, 'INVALID_INPUT', 'Choisis : valider ou refuser.');
    const app = await q(db.from('partner_applications').select('user_id').eq('id', t.application_id).maybeSingle()) as Row | null;
    if (app) await notifyUsers(db, [app.user_id], { title: body.decision === 'APPROVED' ? 'Grille de frais validée' : 'Grille de frais refusée', body: `${body.decision === 'APPROVED' ? 'Elle s’applique aux nouveaux dossiers.' : 'Motif'} : ${note}`, dedupeKey: `desk-tariff-decided:${t.id}` }).catch(() => []);
    return { ok: true };
  }
  if (parts[1] === 'desk-settlements' && parts[2] && method === 'POST') {
    const err = settlementRefError(body.reference);
    if (err) fail(400, 'INVALID_INPUT', err);
    if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Guichet invalide.');
    const rows = await q(db.from('desk_charges').update({ status: 'PAID', paid_at: now(), settlement_reference: str(body.reference), recorded_by: actor.id }).eq('application_id', parts[2]).eq('payer', 'AGENCY').eq('status', 'DUE').select('id, census_id, amount')) as Row[];
    for (const c of rows) await event(ctx, parts[2], c.census_id, 'AGENCY_SETTLED', { note: `Part de l’agence réglée · ${c.amount} · ${str(body.reference)}` });
    return { settled: rows.length, amount: rows.reduce((s, c) => s + c.amount, 0) };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
