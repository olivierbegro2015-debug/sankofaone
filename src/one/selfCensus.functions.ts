import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sessionOf } from './sessionClaims';
import { censusDemographics, normalizeSelfCensus, selfCensusError, censusSeesIndividuals, maskSmallGroups, maskDemographics } from './selfCensus';

export type SelfCensusView = { answers: Record<string, string | number | boolean>; commune: string; orientation: { labels?: string[]; note?: string }; status: string; consentReminders: boolean; consentShare: boolean; updatedAt: string } | null;

export const loadSelfCensus = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SelfCensusView> => {
    const { data, error } = await context.supabase.from('informal_self_census').select('answers,commune,orientation,status,consent_reminders,consent_share,updated_at,consent_demographics,sex,age_band').eq('user_id', context.userId).maybeSingle();
    if (error) throw new Error('Lecture impossible.');
    return data ? { answers: { ...data.answers as Record<string, string | number | boolean>, consentDemographics: data.consent_demographics, sex: data.consent_demographics ? data.sex ?? '' : '', ageBand: data.consent_demographics ? data.age_band ?? '' : '' }, commune: data.commune, orientation: data.orientation as never, status: data.status, consentReminders: data.consent_reminders, consentShare: data.consent_share, updatedAt: data.updated_at } : null;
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
    try { await saveSelfCensus(supabaseAdmin, { userId: context.userId, waId: null }, data, 'WEB'); return { ok: true }; }
    catch { return { ok: false, message: 'Enregistrement impossible. Réessaie.' }; }
  });

export type SelfCensusDesk = { demographics: ReturnType<typeof censusDemographics>; total: number; byCommune: [string, number][]; byPath: [string, number][]; byIncome: [string, number][]; web: number; whatsapp: number; shared: { firstName: string; activity: string; commune: string; path: string; channel: string; at: string }[] };

/** GUDE-PME desk accounts and CI/global admins: global counts, plus individual rows only for people who said yes. */
export const listSelfCensusForDesk = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SelfCensusDesk> => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { censusDeskRole } = await import('./selfCensus.server');
    let role = await censusDeskRole(db, context.userId);
    let allowed = role !== null;
    if (!allowed) {
      const admin = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
      if (admin.data) {
        const { data: scopes } = await context.supabase.from('admin_scopes').select('scope').eq('user_id', context.userId);
        allowed = (scopes ?? []).some(s => s.scope === 'ALL' || s.scope === 'CI');
        if (allowed) role = 'ADMIN';
      }
    }
    if (!allowed) throw new Error('Réservé au guichet GUDE-PME et à l’administration.');
    const totals = await db.rpc('self_census_demographic_totals');
    if (totals.error || !totals.data) throw new Error('Lecture des statistiques impossible.');
    // Every row is counted (pages of 1000), not only the latest 5000.
    const data: any[] = [];
    for (let from = 0; ; from += 1000) {
      const page = await db.from('informal_self_census').select('answers,commune,orientation,channel,consent_share,created_at').eq('country', 'CI').order('created_at', { ascending: false }).order('id').range(from, from + 999);
      if (page.error) throw new Error('Lecture impossible.');
      data.push(...(page.data ?? [])); if ((page.data ?? []).length < 1000) break;
    }
    const count = (keys: string[]) => { const m = new Map<string, number>(); for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
    const rows = data ?? [];
    const label = (r: (typeof rows)[number]) => (r.orientation as { labels?: string[] })?.labels?.[0] ?? '';
    return {
      demographics: maskDemographics(totals.data as ReturnType<typeof censusDemographics>),
      total: rows.length, web: rows.filter(r => r.channel === 'WEB').length, whatsapp: rows.filter(r => r.channel === 'WHATSAPP').length,
      byCommune: maskSmallGroups(count(rows.map(r => r.commune || '—'))).slice(0, 21), byPath: maskSmallGroups(count(rows.map(label))), byIncome: maskSmallGroups(count(rows.map(r => String((r.answers as Record<string, unknown>)['income'] ?? '')))),
      shared: !censusSeesIndividuals(role) ? [] : rows.filter(r => r.consent_share).slice(0, 200).map(r => { const a = r.answers as Record<string, string>; return { firstName: a['firstName'] ?? '', activity: a['activity'] ?? '', commune: r.commune, path: label(r), channel: r.channel, at: r.created_at }; }),
    };
  });
