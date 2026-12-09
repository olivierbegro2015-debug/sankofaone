import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { parseAnalyticsFilters, analyticsCountryScope, buildAdminAnalytics, type AdminAnalytics, type AnalyticsRows } from './adminAnalyticsRules';
export type { AdminAnalytics } from './adminAnalyticsRules';

/** Filtering is checked server-side after the admin's country grants, before any privileged reads. */
export const adminAnalytics = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => parseAnalyticsFilters(data))
  .handler(async ({ data: filters, context }): Promise<AdminAnalytics> => {
    const admin = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (admin.error || !admin.data) throw new Error('Réservé à l’administration.');
    const { data: sc, error: scopeError } = await context.supabase.from('admin_scopes').select('scope').eq('user_id', context.userId);
    if (scopeError) throw new Error('Vérification du périmètre impossible.');
    const { adminScope } = await import('./adminScope');
    const scope = adminScope((sc ?? []).map(s => String(s.scope)));
    const countries = analyticsCountryScope(scope, filters);
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const start = `${filters.start}T00:00:00Z`, end = new Date(Date.parse(`${filters.end}T00:00:00Z`) + 86400000).toISOString();
    const all = async (table: string, cols: string, date: string | null = 'created_at', countryColumn = false, businessScope = false, openEnded = false) => {
      const out: Record<string, unknown>[] = [];
      for (let from = 0; ; from += 1000) {
        if (from >= 100000) throw new Error('Trop de résultats : choisis une période plus courte.');
        const projection = businessScope && countries !== null ? `${cols},businesses!inner(country)` : cols;
        let q: any = db.from(table as never).select(projection).order('id').range(from, from + 999);
        if (date) { q = q.gte(date, start); if (!openEnded) q = q.lt(date, end); }
        if (countryColumn && countries !== null) q = q.in('country', countries);
        if (businessScope && countries !== null) q = q.in('businesses.country', countries);
        const { data, error } = await q;
        if (error) throw new Error('Lecture des analyses impossible.');
        const rows = (data ?? []) as Record<string, unknown>[];
        out.push(...rows); if (rows.length < 1000) return out;
      }
    };
    const globalRows = countries === null;
    const untracked = ['ALL', 'unknown'].includes(filters.channel);
    const empty = () => Promise.resolve([] as Record<string, unknown>[]);
    const [businesses, profiles, records, proofs, paymentsCreated, paymentsPaid, wa, ai, funnel, census] = await Promise.all([
      untracked ? all('businesses', 'id,country,created_at', null, true) : empty(),
      globalRows && untracked ? all('profiles', 'id,created_at') : empty(),
      untracked ? all('records', 'id,business_id,kind,status,created_at,updated_at', 'created_at', false, true) : empty(),
      // A proof recorded in the period may have been touched later: read from the start, then filter on officialRecordedAt.
      untracked ? all('records', 'id,business_id,kind,status,created_at,updated_at,official_recorded_at:data->>officialRecordedAt', 'updated_at', false, true, true) : empty(),
      untracked ? all('payments', 'id,business_id,product,amount,currency,status,created_at,paid_at', 'created_at', false, true) : empty(),
      untracked ? all('payments', 'id,business_id,product,amount,currency,status,created_at,paid_at', 'paid_at', false, true) : empty(),
      globalRows && ['ALL', 'whatsapp'].includes(filters.channel) ? all('whatsapp_messages', 'id,direction,status,created_at') : empty(),
      all('ai_interactions', 'id,business_id,feature,channel,country,created_at', 'created_at', true),
      all('funnel_events', 'id,event,channel,country,created_at', 'created_at', true),
      countries === null || countries.includes('CI') ? all('informal_self_census', 'id,channel,created_at') : empty(),
    ]);
    const payments = [...new Map([...paymentsCreated, ...paymentsPaid].map(r => [String(r['id']), r])).values()];
    const rows: AnalyticsRows = { businesses, profiles, records, proofs, payments, wa, ai, funnel, census };
    return buildAdminAnalytics(rows, filters, scope);
  });
