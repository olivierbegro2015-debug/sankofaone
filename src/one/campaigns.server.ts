// Omnicanal lot 2 : campagnes (back-office) et attribution des inscriptions. Toujours appelé à travers le moteur.
import { fail, object, now } from './engineBase.server';
import type { Row } from './engineBase.server';
import type { EngineContext } from './engineContext.server';
import { COUNTRIES } from './countries';
import { publicBaseUrl } from './publicUrl';
import { CAMPAIGN_CHANNEL_LABEL, CAMPAIGN_WINDOW_DAYS, attributionDecision, campaignCodeFrom, campaignInputError, campaignLink, campaignStats, canManageCampaign, isCampaignCode, type CampaignChannel } from './campaigns';

type Scope = { global: boolean; countries: string[] };
const NONE = ['00000000-0000-0000-0000-000000000000'];

/** POST /v2/campaigns/attribute : lie le compte connecté à sa première campagne (une seule fois, jamais modifiée). */
export async function attributeCampaign(ctx: EngineContext, body: unknown) {
  const { db, actor, q } = ctx;
  const o = object(body);
  const code = String(o.code ?? '');
  if (!isCampaignCode(code)) return { attributed: false, reason: 'UNKNOWN' };
  const capturedAtMs = Number(o.capturedAt);
  const [campaign, existing, profile] = await Promise.all([
    q(db.from('acquisition_campaigns').select('id, active').eq('code', code).maybeSingle()) as Promise<Row | null>,
    q(db.from('campaign_attributions').select('id').eq('user_id', actor.id).maybeSingle()) as Promise<Row | null>,
    q(db.from('profiles').select('created_at').eq('id', actor.id).maybeSingle()) as Promise<Row | null>,
  ]);
  const decision = attributionDecision({ capturedAtMs, accountCreatedAtMs: profile ? Date.parse(String(profile.created_at)) : NaN, nowMs: Date.now(), campaign: campaign ? { active: Boolean(campaign.active) } : null, alreadyAttributed: Boolean(existing) });
  if (!decision.ok) return { attributed: false, reason: decision.reason };
  const { error } = await db.from('campaign_attributions').insert({ campaign_id: campaign!.id, user_id: actor.id, captured_at: new Date(capturedAtMs).toISOString() });
  if (error) { if (error.code === '23505') return { attributed: false, reason: 'ALREADY' }; console.error('campaign attribution', error.message); fail(500, 'INTERNAL_ERROR', 'Réessaie plus tard.'); }
  return { attributed: true };
}

/** /v2/admin/campaigns… : Olivier (ALL) partout ; un admin pays dans son pays, quand l'interrupteur « campaign_links » est ouvert. */
export async function adminCampaignRoutes(ctx: EngineContext, scope: Scope, method: string, parts: string[], body: unknown): Promise<unknown> {
  const { db, actor, q } = ctx;
  if (!scope.global) {
    const { switchOn } = await import('./switches.server');
    if (!(await switchOn(db, 'campaign_links'))) fail(403, 'FEATURE_OFF', 'Les liens de campagne sont pour l’instant réservés à l’administration globale.');
  }
  const allowed = scope.global ? COUNTRIES.map(c => c.code) : scope.countries;
  const view = (r: Row, stats?: { signups: number; dossiers: number; paid: number }) => ({
    id: r.id as string, code: r.code as string, name: r.name as string, country: r.country as string, channel: r.channel as CampaignChannel,
    channelLabel: CAMPAIGN_CHANNEL_LABEL[r.channel as CampaignChannel] ?? String(r.channel), active: Boolean(r.active), createdAt: r.created_at as string, revision: Number(r.revision),
    link: campaignLink(publicBaseUrl(), String(r.country), String(r.code)), stats: stats ?? { signups: 0, dossiers: 0, paid: 0 },
  });

  if (method === 'GET' && !parts[2]) {
    let query = db.from('acquisition_campaigns').select('*').order('created_at', { ascending: false }).limit(200);
    if (!scope.global) query = query.in('country', scope.countries.length ? scope.countries : ['--']);
    const rows = await q(query) as Row[];
    const ids = rows.map(r => r.id as string);
    // Paged by 1000 (data API ceiling) so campaign counts are not cut at 1000 sign-ups.
    const attributions: { campaign_id: string; user_id: string }[] = [];
    for (let from = 0; ids.length && from < 50000; from += 1000) {
      const page = await q(db.from('campaign_attributions').select('campaign_id, user_id').in('campaign_id', ids).order('campaign_id').order('user_id').range(from, from + 999)) as { campaign_id: string; user_id: string }[];
      attributions.push(...page);
      if (page.length < 1000) break;
    }
    const users = [...new Set(attributions.map(a => a.user_id))];
    // By groups of 100 ids, each group paged: counts are not cut at 1000 and requests stay short.
    const { readPages } = await import('./pagedRead');
    const byGroups = async <T,>(ids2: string[], read: (group: string[], a: number, b: number) => PromiseLike<T[]>) => { const out: T[] = []; for (let i = 0; i < ids2.length; i += 100) out.push(...await readPages((a, b) => read(ids2.slice(i, i + 100), a, b))); return out; };
    const owners = await byGroups(users, (g, a, b) => q(db.from('memberships').select('user_id, business_id').eq('role', 'OWNER').in('user_id', g).order('user_id').order('business_id').range(a, b)) as Promise<{ user_id: string; business_id: string }[]>);
    const bids = [...new Set(owners.map(o => o.business_id))];
    const [formalizations, payments] = await Promise.all([
      byGroups(bids, (g, a, b) => q(db.from('records').select('business_id').eq('kind', 'formalizations').in('business_id', g).order('id').range(a, b)) as Promise<{ business_id: string }[]>),
      byGroups(users, (g, a, b) => q(db.from('payments').select('user_id, status').in('user_id', g).eq('status', 'PAID').order('id').range(a, b)) as Promise<{ user_id: string | null; status: string }[]>),
    ]);
    const stats = campaignStats({ attributions, owners, formalizations, payments });
    return { items: rows.map(r => view(r, stats.get(r.id as string))), countries: allowed, windowDays: CAMPAIGN_WINDOW_DAYS };
  }

  if (method === 'POST' && !parts[2]) {
    const o = object(body);
    const input = { name: typeof o.name === 'string' ? o.name.trim() : o.name, country: o.country, channel: o.channel };
    const err = campaignInputError(input); if (err) fail(400, 'INVALID_INPUT', err);
    if (!COUNTRIES.some(c => c.code === input.country) || !canManageCampaign(scope, String(input.country))) fail(403, 'FORBIDDEN', 'Ce pays ne fait pas partie de ton périmètre.');
    for (let attempt = 0; attempt < 4; attempt++) {
      const code = campaignCodeFrom(crypto.getRandomValues(new Uint8Array(8)));
      const { data: row, error } = await db.from('acquisition_campaigns').insert({ code, name: input.name, country: input.country, channel: input.channel, created_by: actor.id }).select('*').single();
      if (error) { if (error.code === '23505') continue; console.error('campaign insert', error.message); fail(500, 'INTERNAL_ERROR', 'La campagne n’a pas pu être créée. Réessaie.'); }
      await q(db.from('acquisition_campaign_events').insert({ campaign_id: (row as Row).id, action: 'CREATED', actor: actor.id }));
      return view(row as Row);
    }
    fail(500, 'INTERNAL_ERROR', 'La campagne n’a pas pu être créée. Réessaie.');
  }

  if (method === 'POST' && parts[2] && parts[3] === 'active') {
    const o = object(body);
    if (typeof o.active !== 'boolean') fail(400, 'INVALID_INPUT', 'Choix invalide.');
    const row = await q(db.from('acquisition_campaigns').select('*').eq('id', String(parts[2]).slice(0, 40)).maybeSingle()) as Row | null;
    if (!row) fail(404, 'NOT_FOUND', 'Campagne introuvable.');
    if (!canManageCampaign(scope, String(row!.country))) fail(403, 'FORBIDDEN', 'Ce pays ne fait pas partie de ton périmètre.');
    if (Boolean(row!.active) === o.active) return view(row!);
    const revision = Number(row!.revision);
    if (Number(o.revision) !== revision) fail(409, 'STALE_REVISION', 'La campagne a changé entre-temps. Recharge la liste.');
    const updated = await q(db.from('acquisition_campaigns').update({ active: o.active, updated_at: now(), revision: revision + 1 }).eq('id', row!.id).eq('revision', revision).select('*')) as Row[];
    if (!updated.length) fail(409, 'STALE_REVISION', 'La campagne a changé entre-temps. Recharge la liste.');
    await q(db.from('acquisition_campaign_events').insert({ campaign_id: row!.id, action: o.active ? 'REACTIVATED' : 'DEACTIVATED', actor: actor.id }));
    return view(updated[0]!);
  }
  fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
