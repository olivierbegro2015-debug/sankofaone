// COLLECTIF F02-01 : aide aux bénéficiaires, côté serveur. Every step goes through the desk_aid_step database
// function, which re-checks under lock the open dossier, the state, the four-eyes rule and the campaign limits.
import type { DeskCtx } from '../stateDesk.server';
import { AID_CONDITIONS, AID_STATE_LABEL, AID_VERSION, aidCoverage, aidEligibility, aidPolicyError, aidState, aidStepError, aidUsage, applyAid, conditionCheck, hasAid, type AidAction, type AidAnswers, type AidDecision, type AidPolicy } from './aid';
import { chargesFor, defaultTariff, tariffTotals, type ChargeDraft, type Tariff } from './tariff';

type Row = any;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown) => (v === '' || v === null || v === undefined ? undefined : Number(v));

/** Campaign aid policy from the form, keeping only known fields (validated by aidPolicyError). */
export function parseAidPolicy(v: unknown): AidPolicy | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const d = v as Row;
  const mode = str(d.mode) as AidPolicy['mode'];
  if (!mode || mode === 'NONE') return { mode: 'NONE' };
  const conditions = Array.isArray(d.conditions) ? d.conditions.map(String) : [];
  const p: AidPolicy = { mode, places: num(d.places), budget: num(d.budget), funder: str(d.funder), conditions: conditions as AidPolicy['conditions'] };
  if (mode === 'PERCENT') p.percent = num(d.percent);
  if (mode === 'FIXED') p.amount = num(d.amount);
  if (conditions.includes('SMALL_REVENUE')) p.revenueCap = num(d.revenueCap);
  if (conditions.includes('TARGET_PUBLIC')) { p.targetPublic = str(d.targetPublic) as AidPolicy['targetPublic']; if (p.targetPublic !== 'WOMEN') p.youthMaxAge = num(d.youthMaxAge); }
  return p;
}

export async function approvedTariff(ctx: DeskCtx, app: string): Promise<{ tariff: Tariff; row: Row | null }> {
  const row = await ctx.q(ctx.db.from('desk_tariffs').select('id, version, mode, lines').eq('application_id', app).eq('status', 'APPROVED').maybeSingle()) as Row | null;
  return { tariff: row ? { mode: row.mode, lines: row.lines } : defaultTariff(), row };
}

const toDecision = (d: Row): AidDecision & { id: string; note: string | null; seq: number } => ({ id: d.id, action: d.action, actorId: d.actor_user_id, coveredAmount: d.covered_amount, createdAt: `${d.created_at}#${String(d.seq).padStart(12, '0')}`, note: d.note, seq: Number(d.seq) });
async function decisions(ctx: DeskCtx, censusId: string) {
  const rows = await ctx.q(ctx.db.from('desk_aid_decisions').select('id, seq, action, actor_user_id, covered_amount, note, created_at').eq('census_id', censusId).order('seq', { ascending: true }).limit(200)) as Row[];
  return rows.map(toDecision);
}
async function campaignOf(ctx: DeskCtx, app: string, r: Row): Promise<Row | null> {
  if (!r.campaign_id) return null;
  return await ctx.q(ctx.db.from('desk_units').select('id, name, active, details').eq('id', r.campaign_id).eq('application_id', app).maybeSingle()) as Row | null;
}
async function usageOf(ctx: DeskCtx, campaignId: string) {
  // Paged (1000 rows per request): the newest decisions must count in the places and budget used.
  const { readPages } = await import('../pagedRead');
  const rows = await readPages((a, b) => ctx.q(ctx.db.from('desk_aid_decisions').select('census_id, seq, action, actor_user_id, covered_amount, created_at').eq('campaign_id', campaignId).order('seq', { ascending: true }).range(a, b)) as Promise<Row[]>, 200_000);
  const by = new Map<string, AidDecision[]>();
  for (const d of rows) by.set(d.census_id, [...(by.get(d.census_id) ?? []), toDecision(d)]);
  return aidUsage([...by.values()].map(aidState));
}

/** Charges of a dossier, with the validated aid moved to the agency. */
export async function chargesWithAid(ctx: DeskCtx, censusId: string, tariff: Tariff): Promise<ChargeDraft[]> {
  const base = chargesFor(tariff);
  const last = aidState(await decisions(ctx, censusId));
  return last?.action === 'VALIDATED' ? applyAid(base, Math.min(last.coveredAmount, tariffTotals(tariff).entrepreneur)) : base;
}

export type AidRights = { propose: boolean; decide: boolean };
/** What the dossier screen shows about the campaign aid (null when the campaign has none). */
export async function aidView(ctx: DeskCtx, app: string, r: Row, rights: AidRights, names: Map<string, string>) {
  const campaign = await campaignOf(ctx, app, r);
  const policy = campaign?.details?.aid as AidPolicy | undefined;
  if (!campaign || !hasAid(policy)) return null;
  const [history, usage, { tariff }] = await Promise.all([decisions(ctx, r.id), usageOf(ctx, campaign.id), approvedTariff(ctx, app)]);
  const current = aidState(history);
  const opened = Boolean(r.dossier_id);
  const can = (step: AidAction) => !aidStepError(step, current, ctx.actor.id, opened);
  return {
    campaign: { id: campaign.id, name: campaign.name, active: campaign.active }, policy, version: AID_VERSION,
    checks: (policy.conditions ?? []).map(c => ({ id: c, text: conditionCheck(c, policy, str(campaign.details?.territory)) })),
    estimate: aidCoverage(policy, tariffTotals(tariff).entrepreneur), withoutAid: tariffTotals(tariff).entrepreneur,
    usage, state: current?.action ?? 'NONE', stateLabel: AID_STATE_LABEL[current?.action ?? 'NONE'], covered: current?.action === 'VALIDATED' || current?.action === 'PROPOSED' ? current.coveredAmount : 0, opened,
    history: history.map(h => ({ id: h.id, action: h.action, label: AID_STATE_LABEL[h.action], by: names.get(h.actorId) ?? 'Agent', amount: h.coveredAmount, note: h.note, at: h.createdAt.split('#')[0] })),
    can: { propose: rights.propose && campaign.active && can('PROPOSED'), decide: rights.decide && can('VALIDATED'), withdraw: rights.decide && can('WITHDRAWN') },
  };
}

const DB_ERRORS: Record<string, [number, string]> = {
  NOT_FOUND: [404, 'Recensement introuvable.'], OPENED: [409, 'Le dossier est déjà ouvert : ses frais sont fixés. L’aide se décide avant l’ouverture.'],
  NO_CAMPAIGN: [400, 'Cet entrepreneur n’est rattaché à aucune campagne.'], NO_AID: [400, 'Cette campagne ne prévoit pas d’aide.'], ARCHIVED: [409, 'Cette campagne est archivée.'],
  STATE: [409, 'L’aide de cet entrepreneur vient de changer. Actualise.'], SAME_PERSON: [403, 'Une autre personne doit valider : tu as fait la proposition.'],
  NO_PLACE: [409, 'Toutes les places de l’aide de cette campagne sont prises.'], NO_BUDGET: [409, 'Le budget de l’aide de cette campagne ne suffit plus pour cet entrepreneur.'],
};

/** POST …/census/<id>/aid { step, answers?, note? } */
export async function aidStepApi(ctx: DeskCtx, app: string, r: Row, rights: AidRights, body: Row): Promise<{ ok: true; state: AidAction }> {
  const step = str(body.step) as AidAction;
  if (!['PROPOSED', 'VALIDATED', 'REJECTED', 'WITHDRAWN'].includes(step)) ctx.fail(400, 'INVALID_INPUT', 'Étape inconnue.');
  if (step === 'PROPOSED' ? !rights.propose : !rights.decide) ctx.fail(403, 'FORBIDDEN', step === 'PROPOSED' ? 'Ton rôle ne permet pas de proposer une aide.' : 'Ton rôle ne permet pas de décider d’une aide.');
  const campaign = await campaignOf(ctx, app, r);
  const policy = campaign?.details?.aid as AidPolicy | undefined;
  if (!campaign || !policy || policy.mode === 'NONE') ctx.fail(400, 'INVALID_INPUT', 'Cette campagne ne prévoit pas d’aide.');
  if (aidPolicyError(policy)) ctx.fail(409, 'INVALID_STATE', 'Les règles de l’aide de cette campagne sont incomplètes : la direction doit les corriger.');
  const err = aidStepError(step, aidState(await decisions(ctx, r.id)), ctx.actor.id, Boolean(r.dossier_id));
  if (err) ctx.fail(409, 'INVALID_STATE', err);
  let answers: AidAnswers = {}, covered = 0;
  const note = str(body.note).slice(0, 500);
  if (step === 'PROPOSED') {
    const raw = (body.answers ?? {}) as Row;
    for (const c of AID_CONDITIONS) if ((policy!.conditions ?? []).includes(c)) answers[c] = raw[c] === true;
    const { eligible, missing } = aidEligibility(policy!, answers, { hasRccm: Boolean(r.has_rccm) });
    if (!eligible) ctx.fail(400, 'INVALID_INPUT', missing.includes('NOT_REGISTERED') && r.has_rccm ? 'Cette activité a déjà un RCCM : la campagne réserve l’aide aux activités pas encore immatriculées.' : 'Confirme chaque condition de la campagne pour proposer l’aide.');
    covered = aidCoverage(policy!, tariffTotals((await approvedTariff(ctx, app)).tariff).entrepreneur);
    if (!covered) ctx.fail(400, 'INVALID_INPUT', 'Il n’y a rien à payer pour cet entrepreneur : l’aide n’est pas utile.');
  }
  if (step === 'REJECTED' && note.length < 3) ctx.fail(400, 'INVALID_INPUT', 'Écris la raison du refus.');
  const res = await ctx.q(ctx.db.rpc('desk_aid_step', { _census: r.id, _action: step, _actor: ctx.actor.id, _answers: answers, _covered: covered, _note: note, _version: AID_VERSION })) as string;
  if (res !== 'OK') { const [status, message] = DB_ERRORS[res] ?? [409, 'Action impossible.']; ctx.fail(status, 'INVALID_STATE', message); }
  await ctx.q(ctx.db.from('desk_dossier_events').insert({ application_id: app, census_id: r.id, actor_id: ctx.actor.id, action: `AID_${step}`, note: [AID_STATE_LABEL[step], covered ? String(covered) : '', note].filter(Boolean).join(' · ').slice(0, 2000) }));
  return { ok: true, state: step };
}

/** Places and budget used per campaign that has an aid. */
export async function aidUsageApi(ctx: DeskCtx, app: string) {
  const units = await ctx.q(ctx.db.from('desk_units').select('id, details').eq('application_id', app).eq('kind', 'CAMPAIGN')) as Row[];
  const out: { campaignId: string; places: number; budget: number }[] = [];
  for (const u of units) if (hasAid(u.details?.aid)) out.push({ campaignId: u.id, ...(await usageOf(ctx, u.id)) });
  return out;
}
