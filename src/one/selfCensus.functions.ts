import { callbackAssignment, callbackVisible, CALLBACK_DELAY_MS } from './censusCallback';
import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';
import { censusDemographics, normalizeSelfCensus, selfCensusError, censusSeesIndividuals, maskSmallGroups, maskChannels, maskDemographics, type DeskDemographics, callbackTask, CALLBACK_PHONE_ERROR } from './selfCensus';

export type SelfCensusView = { answers: Record<string, string | number | boolean>; commune: string; orientation: { labels?: string[]; note?: string }; status: string; consentReminders: boolean; consentShare: boolean; updatedAt: string } | null;

export const loadSelfCensus = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SelfCensusView> => {
    const { data, error } = await context.supabase.from('informal_self_census').select('answers,commune,orientation,status,consent_reminders,consent_share,updated_at,consent_demographics,sex,age_band').eq('user_id', context.userId).maybeSingle();
    if (error) throw new Error('Lecture impossible.');
    return data ? { answers: { ...data.answers as Record<string, string | number | boolean>, consentDemographics: data.consent_demographics, sex: data.consent_demographics ? data.sex ?? '' : '', ageBand: data.consent_demographics ? data.age_band ?? '' : '' }, commune: data.commune, orientation: { labels: (data.orientation as { labels?: string[] })?.labels ?? [], note: (data.orientation as { note?: string })?.note ?? '' }, status: data.status, consentReminders: data.consent_reminders, consentShare: data.consent_share, updatedAt: data.updated_at } : null;
  });

export const submitSelfCensus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => normalizeSelfCensus((d && typeof d === 'object' ? d : {}) as Record<string, unknown>))
  .handler(async ({ data, context }): Promise<{ ok: boolean; message?: string }> => {
    const err = selfCensusError(data);
    if (err) return { ok: false, message: err };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { secondStepMissing } = await import('./authOtp.server');
    if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) return { ok: false, message: 'Confirme d’abord ton code de connexion.' };
    const { saveSelfCensus } = await import('./selfCensus.server');
    if (data.consentCallback && !data.callbackPhone) return { ok: false, message: CALLBACK_PHONE_ERROR };
    try { await saveSelfCensus(supabaseAdmin, { userId: context.userId, waId: null }, data, 'WEB'); return { ok: true }; }
    catch { return { ok: false, message: 'Enregistrement impossible. Réessaie.' }; }
  });

export type SelfCensusDesk = { canAssign: boolean; advisers: { userId: string; name: string }[]; demographics: DeskDemographics; total: number; byCommune: [string, number][]; byPath: [string, number][]; byIncome: [string, number][]; web: number | null; whatsapp: number | null; shared: { firstName: string; activity: string; commune: string; path: string; channel: string; at: string }[]; callbacks: { id: string; firstName: string; activity: string; commune: string; unknown: string[]; contact: string | null; channel: string; at: string; assignee: string | null; assigneeName: string; dueAt: string }[] };

/** Same two checks as sankofaApi: the desk reads and acts only after the second code. */
async function requireSecondCode(db: any, context: { userId: string; claims: Parameters<typeof sessionOf>[0] }): Promise<void> {
  const { secondStepMissing, staffSecondCodeMissing } = await import('./authOtp.server');
  if (await secondStepMissing(db, context.userId, sessionOf(context.claims))) throw new Error('Confirme d’abord ton code de connexion.');
  if (await staffSecondCodeMissing(db, context.userId)) throw new Error('Active d’abord ton second code de connexion dans « Aide / paramètres », puis reviens ici.');
}

/** Desk role of the caller, or ADMIN for a global or Ivorian administrator, else null. */
async function viewerRole(db: any, context: { userId: string; supabase: any }): Promise<string | null> {
  const { censusDeskRole } = await import('./selfCensus.server');
  const role = await censusDeskRole(db, context.userId);
  if (role) return role;
  const admin = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!admin.data) return null;
  const { data: scopes } = await context.supabase.from('admin_scopes').select('scope').eq('user_id', context.userId);
  return (scopes ?? []).some((s: { scope: string }) => s.scope === 'ALL' || s.scope === 'CI') ? 'ADMIN' : null;
}

/** GUDE-PME desk accounts and CI/global admins: global counts, plus individual rows only for people who said yes. */
export const listSelfCensusForDesk = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SelfCensusDesk> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    await requireSecondCode(db, context);
    const role = await viewerRole(db, context);
    if (!role) throw new Error('Réservé au guichet GUDE-PME et à l’administration.');
    const canAssign = censusSeesIndividuals(role);
    const { callbackAdvisers } = await import('./selfCensus.server');
    const advisers = canAssign ? await callbackAdvisers(db) : [];
    const totals = await db.rpc('self_census_demographic_totals');
    if (totals.error || !totals.data) throw new Error('Lecture des statistiques impossible.');
    // Every row is counted (pages of 1000), not only the latest 5000.
    const data: any[] = [];
    for (let from = 0; ; from += 1000) {
      const page = await db.from('informal_self_census').select('id,answers,commune,orientation,channel,consent_share,status,created_at,updated_at').eq('country', 'CI').order('created_at', { ascending: false }).order('id').range(from, from + 999);
      if (page.error) throw new Error('Lecture impossible.');
      data.push(...(page.data ?? [])); if ((page.data ?? []).length < 1000) break;
    }
    const count = (keys: string[]) => { const m = new Map<string, number>(); for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const rows = data ?? [];
    const label = (r: (typeof rows)[number]) => (r.orientation as { labels?: string[] })?.labels?.[0] ?? '';
    return {
      canAssign, advisers,
      demographics: maskDemographics(totals.data as ReturnType<typeof censusDemographics>),
      total: rows.length, ...maskChannels(rows.filter(r => r.channel === 'WEB').length, rows.filter(r => r.channel === 'WHATSAPP').length),
      byCommune: maskSmallGroups(count(rows.map(r => r.commune || '—'))).slice(0, 21), byPath: maskSmallGroups(count(rows.map(label))), byIncome: maskSmallGroups(count(rows.map(r => String((r.answers as Record<string, unknown>)['income'] ?? '')))),
      shared: !censusSeesIndividuals(role) ? [] : rows.filter(r => r.consent_share).slice(0, 200).map(r => { const a = r.answers as Record<string, string>; return { firstName: a['firstName'] ?? '', activity: a['activity'] ?? '', commune: r.commune, path: label(r), channel: r.channel, at: r.created_at }; }),
      // Tâches de rappel : fiches partagées avec une réponse « Je ne sais pas », pas encore rappelées.
      callbacks: rows.flatMap(r => {
        const a = (r.answers ?? {}) as Record<string, unknown>;
        const unknown = callbackTask({ answers: a, orientation: (r.orientation ?? {}) as Record<string, unknown>, consentShare: r.consent_share, status: r.status });
        const o = (r.orientation ?? {}) as Record<string, unknown>;
        const assigned = callbackAssignment(o, r.updated_at);
        const dueAt = assigned?.dueAt ?? new Date(Date.parse(r.updated_at) + CALLBACK_DELAY_MS).toISOString();
        return unknown && callbackVisible(canAssign, context.userId, o) ? [{ id: String(r.id), firstName: String(a['firstName'] ?? ''), activity: String(a['activity'] ?? ''), commune: r.commune, unknown, assignee: assigned?.userId ?? null, assigneeName: assigned?.name ?? '', dueAt, contact: a['consentCallback'] === true && typeof a['callbackPhone'] === 'string' ? a['callbackPhone'] : null, channel: r.channel, at: r.created_at }] : [];
      }).slice(0, 200),
    };
  });

/** The desk notes that a person who answered « Je ne sais pas » was called back. */
export const markSelfCensusCallback = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => { const id = (d as { id?: unknown } | null)?.id; if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Fiche inconnue.'); return { id }; })
  .handler(async ({ data, context }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    await requireSecondCode(db, context);
    const role = await viewerRole(db, context);
    if (!role) throw new Error('Réservé au responsable du guichet GUDE-PME et à l’administration.');
    const { markCensusCallback } = await import('./selfCensus.server');
    const r = await markCensusCallback(db, data.id, context.userId, new Date(), censusSeesIndividuals(role));
    return r === 'OK' ? { ok: true } : { ok: false, message: r === 'CHANGED' ? 'La personne vient de modifier sa fiche. Recharge la liste.' : 'Ce rappel n’est plus à faire.' };
  });

export const assignSelfCensusCallback = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const v = d as { id?: unknown; userId?: unknown } | null;
    if (typeof v?.id !== 'string' || typeof v.userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(v.id) || !/^[0-9a-f-]{36}$/i.test(v.userId)) throw new Error('Choisis un conseiller.');
    return { id: v.id, userId: v.userId };
  })
  .handler(async ({ data, context }): Promise<{ ok: boolean; message?: string }> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    await requireSecondCode(db, context);
    if (!censusSeesIndividuals(await viewerRole(db, context))) throw new Error('Réservé à la direction du guichet.');
    const { callbackAdvisers, assignCensusCallback } = await import('./selfCensus.server');
    const adviser = (await callbackAdvisers(db)).find(a => a.userId === data.userId);
    if (!adviser) return { ok: false, message: 'Choisis un conseiller actif du guichet.' };
    const r = await assignCensusCallback(db, data.id, adviser, context.userId);
    return r === 'OK' ? { ok: true } : { ok: false, message: r === 'CHANGED' ? 'La personne vient de modifier sa fiche. Recharge la liste.' : 'Ce rappel n’est plus à faire.' };
  });
