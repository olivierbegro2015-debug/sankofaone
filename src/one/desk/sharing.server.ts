// COLLECTIF F02-06 : accords de partage de données des campagnes, côté serveur. The agency direction proposes,
// a global Legalis Africa admin validates (adminSharingApi). Files are produced only while the agreement is in
// force; per-person lines only for people whose latest recorded choice for that agreement is "yes".
// Database triggers keep the agreement content fixed, consents and exports append-only. Rules: sharing.ts.
import type { DeskCtx } from '../stateDesk.server';
import type { AgencyDesk } from '../agencyDesk.server';
import { notifyUsers } from '../notify.server';
import { toCsv } from '../csv';
import { deskCan } from './roles';
import { SECTORS } from './census';
import { flowLabel } from './flow';
import {
  LEVEL_LABEL, NEVER_SHARED, PURPOSE_LABEL, RECIPIENT_KIND_LABEL, SHARE_FIELD_LABEL, SHARING_VERSION, STATE_LABEL,
  HIDDEN_COUNT, SMALL_COUNT, agreementError, agreementState, aggregateTable, consentGranted, consentStepError, consentText, individualTable, sharingAllowed, transitionError,
  type AgreementStatus, type Level, type Purpose, type ShareField, type ShareRow,
} from './sharing';
import type { Member } from './institution.server';
import { readPages } from '../pagedRead';

type Row = any;
const UUID = /^[0-9a-f-]{36}$/i;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const now = () => new Date().toISOString();
const label = { step: (s: string) => flowLabel(s), sector: (id: string) => SECTORS.find(s => s.id === id)?.label ?? id };

export const toAgreement = (a: Row) => {
  const state = agreementState({ status: a.status as AgreementStatus, startsOn: a.starts_on, endsOn: a.ends_on });
  return {
    id: a.id, campaignId: a.campaign_id, recipientName: a.recipient_name, recipientKind: a.recipient_kind, recipientKindLabel: RECIPIENT_KIND_LABEL[a.recipient_kind as keyof typeof RECIPIENT_KIND_LABEL] ?? a.recipient_kind,
    purpose: a.purpose, purposeLabel: PURPOSE_LABEL[a.purpose as Purpose] ?? a.purpose, level: a.level, levelLabel: LEVEL_LABEL[a.level as Level] ?? a.level,
    fields: (a.fields ?? []) as ShareField[], fieldLabels: ((a.fields ?? []) as ShareField[]).map(f => SHARE_FIELD_LABEL[f] ?? f),
    startsOn: a.starts_on, endsOn: a.ends_on, reference: a.reference, note: a.note, status: a.status, state, stateLabel: STATE_LABEL[state],
    proposedAt: a.proposed_at, decidedAt: a.decided_at, decisionNote: a.decision_note, revokedAt: a.revoked_at, revokeReason: a.revoke_reason,
  };
};

async function loadAgreement(ctx: DeskCtx, id: unknown, app?: string): Promise<Row> {
  if (typeof id !== 'string' || !UUID.test(id)) ctx.fail(400, 'INVALID_INPUT', 'Accord invalide.');
  let query = ctx.db.from('desk_sharing_agreements').select('*').eq('id', id);
  if (app) query = query.eq('application_id', app);
  const a = await ctx.q(query.maybeSingle()) as Row | null;
  if (!a) ctx.fail(404, 'NOT_FOUND', 'Accord introuvable.');
  return a;
}

/** Latest choice per person for the given agreements. */
async function consentMap(ctx: DeskCtx, agreementIds: string[], censusId?: string): Promise<Map<string, Map<string, { granted: boolean; at: string }>>> {
  const out = new Map<string, Map<string, { granted: boolean; at: string }>>();
  if (!agreementIds.length) return out;
  for (let from = 0; from < 200_000; from += 1000) {
    let query = ctx.db.from('desk_sharing_consents').select('agreement_id, census_id, granted, seq, created_at').in('agreement_id', agreementIds);
    if (censusId) query = query.eq('census_id', censusId);
    const page = await ctx.q(query.order('seq', { ascending: true }).range(from, from + 999)) as Row[];
    for (const c of page) {
      const m = out.get(c.agreement_id) ?? new Map();
      m.set(c.census_id, { granted: c.granted, at: c.created_at });
      out.set(c.agreement_id, m);
    }
    if (page.length < 1000) break;
  }
  return out;
}
const yesCount = (m?: Map<string, { granted: boolean }>) => [...(m?.values() ?? [])].filter(v => v.granted).length;

async function exportCounts(ctx: DeskCtx, ids: string[]) {
  const rows = ids.length ? await readPages((a, b) => ctx.q(ctx.db.from('desk_sharing_exports').select('agreement_id, created_at').in('agreement_id', ids).order('seq', { ascending: false }).range(a, b)) as Promise<Row[]>) : [];
  const out = new Map<string, { count: number; last: string | null }>();
  for (const r of rows) { const e = out.get(r.agreement_id) ?? { count: 0, last: r.created_at }; e.count++; out.set(r.agreement_id, e); }
  return out;
}

// ---------- Guichet (agence) ----------
/** Routes /v2/desk/sharing[/<id>/{withdraw,revoke,export}]. */
export async function sharingApi(ctx: DeskCtx, desk: AgencyDesk, m: Member, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  const app = desk.applicationId;
  const manage = deskCan(m.role, 'sharing.manage');
  if (method === 'GET' && !parts[2]) {
    if (!manage && !deskCan(m.role, 'stats.view')) fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas de voir les accords de partage.');
    const rows = await q(db.from('desk_sharing_agreements').select('*').eq('application_id', app).order('proposed_at', { ascending: false }).limit(200)) as Row[];
    const ids = rows.map(r => r.id);
    const [consents, exports] = await Promise.all([consentMap(ctx, ids), exportCounts(ctx, ids)]);
    return { canManage: manage, neverShared: NEVER_SHARED, items: rows.map(r => ({ ...toAgreement(r), yes: r.level === 'INDIVIDUAL' ? yesCount(consents.get(r.id)) : null, exports: exports.get(r.id)?.count ?? 0, lastExportAt: exports.get(r.id)?.last ?? null })) };
  }
  if (!manage) fail(403, 'FORBIDDEN', 'Seule la direction de l’agence gère les accords de partage.');
  if (method === 'POST' && !parts[2]) {
    const input = {
      campaignId: str(body.campaignId), recipientName: str(body.recipientName), recipientKind: str(body.recipientKind), purpose: str(body.purpose), level: str(body.level),
      fields: Array.isArray(body.fields) ? body.fields.map(String) : [], startsOn: str(body.startsOn), endsOn: str(body.endsOn), reference: str(body.reference), note: str(body.note) || undefined,
    };
    const err = agreementError(input);
    if (err) fail(400, 'INVALID_INPUT', err);
    if (!UUID.test(input.campaignId)) fail(400, 'INVALID_INPUT', 'Choisis la campagne.');
    const campaign = await q(db.from('desk_units').select('id, name, active').eq('application_id', app).eq('id', input.campaignId).eq('kind', 'CAMPAIGN').maybeSingle()) as Row | null;
    if (!campaign) fail(400, 'INVALID_INPUT', 'Campagne introuvable.');
    if (!campaign.active) fail(409, 'INVALID_STATE', 'Cette campagne est archivée.');
    const fields = input.level === 'INDIVIDUAL' ? input.fields : [];
    const { data, error } = await db.from('desk_sharing_agreements').insert({
      application_id: app, campaign_id: campaign.id, recipient_name: input.recipientName, recipient_kind: input.recipientKind, purpose: input.purpose, level: input.level,
      fields, starts_on: input.startsOn, ends_on: input.endsOn, reference: input.reference, note: input.note ?? null, rules_version: SHARING_VERSION, proposed_by: ctx.actor.id,
    }).select('*').single();
    if (error) { if (error.code === '23505') fail(409, 'INVALID_STATE', 'Un accord avec cet organisme attend déjà la validation de Legalis Africa pour cette campagne.'); console.error('desk sharing', error.message); fail(500, 'INTERNAL_ERROR', 'Enregistrement impossible.'); }
    const admins = await q(db.from('user_roles').select('user_id').eq('role', 'admin').limit(20)) as Row[];
    await notifyUsers(db, admins.map(a => String(a.user_id)), { title: 'Accord de partage à valider', body: `${desk.organization} (${desk.country}) propose de partager des données de la campagne « ${campaign.name} » avec ${input.recipientName}.`, dedupeKey: `desk-sharing:${data.id}` }).catch(() => []);
    return toAgreement(data);
  }
  const a = await loadAgreement(ctx, parts[2], app);
  if (method === 'POST' && parts[3] === 'withdraw') {
    const e = transitionError(a.status, 'WITHDRAWN'); if (e) fail(409, 'INVALID_STATE', e);
    const rows = await q(db.from('desk_sharing_agreements').update({ status: 'WITHDRAWN' }).eq('id', a.id).eq('status', 'PROPOSED').select('id')) as Row[];
    if (!rows.length) fail(409, 'INVALID_STATE', 'Cet accord a déjà changé. Actualise.');
    return { ok: true };
  }
  if (method === 'POST' && parts[3] === 'revoke') return revoke(ctx, a, body);
  if (method === 'GET' && parts[3] === 'export') return exportFile(ctx, desk, a);
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}

async function revoke(ctx: DeskCtx, a: Row, body: Row) {
  const reason = str(body.reason);
  if (reason.length < 3 || reason.length > 1000) ctx.fail(400, 'INVALID_INPUT', 'Écris pourquoi l’accord est arrêté.');
  const e = transitionError(a.status, 'REVOKED'); if (e) ctx.fail(409, 'INVALID_STATE', e);
  const rows = await ctx.q(ctx.db.from('desk_sharing_agreements').update({ status: 'REVOKED', revoked_by: ctx.actor.id, revoked_at: now(), revoke_reason: reason }).eq('id', a.id).eq('status', 'APPROVED').select('id')) as Row[];
  if (!rows.length) ctx.fail(409, 'INVALID_STATE', 'Cet accord a déjà changé. Actualise.');
  return { ok: true };
}

/** File for the recipient: refused at once when the agreement is not in force (stopped, ended, not started). */
async function exportFile(ctx: DeskCtx, desk: AgencyDesk, a: Row) {
  const ag = toAgreement(a);
  if (!sharingAllowed(ag.state)) ctx.fail(409, 'SHARING_NOT_ACTIVE', `Accord ${ag.stateLabel.toLowerCase()} : rien n’est partagé.`);
  const census: Row[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const page = await ctx.q(ctx.db.from('desk_census').select('id, reference, first_name, last_name, commune, city, sector, trade, status, duplicate_of').eq('application_id', desk.applicationId).eq('campaign_id', a.campaign_id).is('duplicate_of', null).order('created_at').range(from, from + 999)) as Row[];
    census.push(...page);
    if (page.length < 1000) break;
  }
  const aid = new Map<string, number>();
  // Paged: a shared file must carry the latest aid decision of every person, not only the first 1000.
  const { readPages } = await import('../pagedRead');
  const decisions = await readPages((x, y) => ctx.q(ctx.db.from('desk_aid_decisions').select('census_id, action, covered_amount, seq').eq('campaign_id', a.campaign_id).order('seq', { ascending: true }).range(x, y)) as Promise<Row[]>, 200_000);
  for (const d of decisions) aid.set(d.census_id, d.action === 'VALIDATED' ? Number(d.covered_amount) : 0);
  const rows: ShareRow[] = census.map(r => ({ id: r.id, reference: r.reference, firstName: r.first_name ?? '', lastName: r.last_name ?? '', commune: r.commune ?? '', city: r.city ?? '', sector: r.sector ?? '', trade: r.trade ?? '', step: r.status, aid: aid.get(r.id) ?? 0 }));
  const day = now().slice(0, 10);
  const head = [`Accord de partage — ${desk.organization} → ${ag.recipientName}`, `Pour : ${ag.purposeLabel} · convention ${ag.reference} · valable jusqu’au ${ag.endsOn}`];
  let csv: string, count: number;
  if (ag.level === 'INDIVIDUAL') {
    const yes = (await consentMap(ctx, [a.id])).get(a.id) ?? new Map();
    const consented = new Set([...yes.entries()].filter(([, v]) => v.granted).map(([k]) => k));
    const t = individualTable(rows, ag.fields, consented, label);
    csv = toCsv(t.header, [[head[0]!], [head[1]!], ['Seules les personnes qui ont dit oui figurent dans ce fichier.'], ...t.lines]);
    count = t.lines.length;
  } else {
    const t = aggregateTable(rows, label);
    csv = toCsv(['Indicateur', 'Détail', 'Nombre'], [[head[0]!, '', ''], [head[1]!, '', ''], [`Les nombres entre 1 et ${SMALL_COUNT - 1} sont masqués (« < ${SMALL_COUNT} »), ainsi que ceux qui permettraient de les retrouver (« ${HIDDEN_COUNT} »).`, '', ''], ...t]);
    count = t.length;
  }
  await ctx.q(ctx.db.from('desk_sharing_exports').insert({ application_id: desk.applicationId, agreement_id: a.id, level: ag.level, fields: ag.fields, row_count: count, actor_user_id: ctx.actor.id }));
  return { name: `partage-${ag.level === 'INDIVIDUAL' ? 'par-personne' : 'chiffres'}-${day}.csv`, csv, rows: count };
}

// ---------- Fiche d'un entrepreneur ----------
export type SharingRights = { consent: boolean };
/** Per-person agreements of the person's campaign, with their current choice (null when none applies). */
export async function sharingView(ctx: DeskCtx, desk: AgencyDesk, r: Row, rights: SharingRights) {
  if (!r.campaign_id) return null;
  const rows = await ctx.q(ctx.db.from('desk_sharing_agreements').select('*').eq('application_id', desk.applicationId).eq('campaign_id', r.campaign_id).eq('level', 'INDIVIDUAL').in('status', ['APPROVED', 'REVOKED']).order('proposed_at', { ascending: false }).limit(50)) as Row[];
  if (!rows.length) return null;
  const consents = await consentMap(ctx, rows.map(a => a.id), r.id);
  const items = rows.map(a => {
    const ag = toAgreement(a);
    const c = consents.get(a.id)?.get(r.id) ?? null;
    const granted = c?.granted === true;
    return {
      id: ag.id, recipientName: ag.recipientName, purposeLabel: ag.purposeLabel, fieldLabels: ag.fieldLabels, endsOn: ag.endsOn, state: ag.state, stateLabel: ag.stateLabel,
      text: consentText({ recipientName: ag.recipientName, purpose: ag.purpose as Purpose, fields: ag.fields, endsOn: ag.endsOn }, desk.organization),
      granted, at: c?.at ?? null,
      can: { grant: rights.consent && !granted && sharingAllowed(ag.state), withdraw: rights.consent && granted },
    };
  }).filter(i => i.state === 'ACTIVE' || i.at);
  return items.length ? { items, neverShared: NEVER_SHARED } : null;
}

/** POST …/census/<id>/sharing { agreementId, grant, personSaidYes } */
export async function sharingConsentApi(ctx: DeskCtx, desk: AgencyDesk, r: Row, rights: SharingRights, body: Row) {
  if (!rights.consent) ctx.fail(403, 'FORBIDDEN', 'Ton rôle ne permet pas de noter l’accord d’un entrepreneur.');
  const a = await loadAgreement(ctx, body.agreementId, desk.applicationId);
  if (a.campaign_id !== r.campaign_id) ctx.fail(400, 'INVALID_INPUT', 'Cet accord ne concerne pas la campagne de cet entrepreneur.');
  const ag = toAgreement(a);
  const history = await ctx.q(ctx.db.from('desk_sharing_consents').select('granted, seq, created_at').eq('agreement_id', a.id).eq('census_id', r.id).order('seq', { ascending: true }).limit(500)) as Row[];
  const current = consentGranted(history.map(h => ({ granted: h.granted, seq: Number(h.seq), at: h.created_at })));
  const grant = body.grant === true;
  const err = consentStepError({ grant, current, personSaidYes: body.personSaidYes === true, state: ag.state, level: ag.level as Level });
  if (err) ctx.fail(409, 'INVALID_STATE', err);
  const text = grant ? consentText({ recipientName: ag.recipientName, purpose: ag.purpose as Purpose, fields: ag.fields, endsOn: ag.endsOn }, desk.organization) : '';
  const { error } = await ctx.db.from('desk_sharing_consents').insert({ application_id: desk.applicationId, agreement_id: a.id, census_id: r.id, granted: grant, consent_text: text, rules_version: SHARING_VERSION, recorded_by: ctx.actor.id });
  if (error) { console.error('desk sharing consent', error.message); ctx.fail(409, 'INVALID_STATE', 'Accord impossible à noter : l’accord de partage n’est plus en cours.'); }
  await ctx.q(ctx.db.from('desk_dossier_events').insert({ application_id: desk.applicationId, census_id: r.id, actor_id: ctx.actor.id, action: grant ? 'SHARING_YES' : 'SHARING_WITHDRAWN', note: `${ag.recipientName} · ${ag.purposeLabel}`.slice(0, 2000) }));
  return { ok: true };
}

// ---------- Back-office Legalis Africa (administrateurs globaux) ----------
export async function adminSharingApi(ctx: DeskCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (method === 'GET' && !parts[2]) {
    const rows = await q(db.from('desk_sharing_agreements').select('*').in('status', ['PROPOSED', 'APPROVED', 'REVOKED']).order('proposed_at', { ascending: false }).limit(300)) as Row[];
    const appIds = [...new Set(rows.map(r => r.application_id))], campIds = [...new Set(rows.map(r => r.campaign_id))];
    const [apps, camps, consents, exports] = await Promise.all([
      appIds.length ? q(db.from('partner_applications').select('id, organization, country').in('id', appIds)) as Promise<Row[]> : Promise.resolve([] as Row[]),
      campIds.length ? q(db.from('desk_units').select('id, name').in('id', campIds)) as Promise<Row[]> : Promise.resolve([] as Row[]),
      consentMap(ctx, rows.filter(r => r.level === 'INDIVIDUAL').map(r => r.id)),
      exportCounts(ctx, rows.map(r => r.id)),
    ]);
    const appOf = new Map(apps.map(a => [a.id, a])), campOf = new Map(camps.map(c => [c.id, c.name]));
    return rows.map(r => ({ ...toAgreement(r), organization: appOf.get(r.application_id)?.organization ?? '', country: appOf.get(r.application_id)?.country ?? '', campaignName: campOf.get(r.campaign_id) ?? '', yes: r.level === 'INDIVIDUAL' ? yesCount(consents.get(r.id)) : null, exports: exports.get(r.id)?.count ?? 0 }));
  }
  const a = await loadAgreement(ctx, parts[2]);
  if (method === 'POST' && parts[3] === 'decide') {
    const note = str(body.note);
    if (note.length < 2 || note.length > 2000) fail(400, 'INVALID_INPUT', 'Écris le motif de ta décision.');
    const decision = body.decision === 'APPROVED' ? 'APPROVED' : body.decision === 'REJECTED' ? 'REJECTED' : null;
    if (!decision) fail(400, 'INVALID_INPUT', 'Choisis : valider ou refuser.');
    const e = transitionError(a.status, decision!); if (e) fail(409, 'INVALID_STATE', e);
    if (decision === 'APPROVED') {
      const err = agreementError({ campaignId: a.campaign_id, recipientName: a.recipient_name, recipientKind: a.recipient_kind, purpose: a.purpose, level: a.level, fields: a.fields ?? [], startsOn: a.starts_on, endsOn: a.ends_on, reference: a.reference, note: a.note ?? undefined });
      if (err) fail(409, 'INVALID_STATE', `Validation impossible : ${err}`);
    }
    const rows = await q(db.from('desk_sharing_agreements').update({ status: decision, decided_by: actor.id, decided_at: now(), decision_note: note }).eq('id', a.id).eq('status', 'PROPOSED').select('id')) as Row[];
    if (!rows.length) fail(409, 'INVALID_STATE', 'Cet accord a déjà changé. Actualise.');
    const app = await q(db.from('partner_applications').select('user_id').eq('id', a.application_id).maybeSingle()) as Row | null;
    if (app) await notifyUsers(db, [app.user_id], { title: decision === 'APPROVED' ? 'Accord de partage validé' : 'Accord de partage refusé', body: `${a.recipient_name} · ${decision === 'APPROVED' ? 'il s’applique entre les dates prévues' : 'motif'} : ${note}`, dedupeKey: `desk-sharing-decided:${a.id}` }).catch(() => []);
    return { ok: true };
  }
  if (method === 'POST' && parts[3] === 'revoke') return revoke(ctx, a, body);
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
