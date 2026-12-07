import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

type Pt = { month: string; value: number };
export type AdminAnalytics = {
  generatedAt: string; scope: string;
  series: { signups: Pt[]; businesses: Pt[]; dossiers: Pt[]; proofs: Pt[]; revenue: Pt[]; payments: Pt[]; waIn: Pt[]; waOut: Pt[]; ai: Pt[]; funnel: Pt[]; selfCensus: Pt[] };
  byCountry: { key: string; value: number; pct: number }[]; revenueByProduct: { key: string; value: number; pct: number }[];
  aiByFeature: { key: string; value: number; pct: number }[]; aiByChannel: { key: string; value: number; pct: number }[];
  funnelByEvent: { key: string; value: number; pct: number }[]; funnelByChannel: { key: string; value: number; pct: number }[];
  dossierStatus: { key: string; value: number; pct: number }[]; paymentStatus: { key: string; value: number; pct: number }[];
  waFailed: number; conversion: { businesses: number; withDossier: number; withProof: number; paying: number };
};

/** 12-month analysis for Legalis Africa admins; a country admin sees only their countries (global-only rows are left out). */
export const adminAnalytics = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminAnalytics> => {
    const admin = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!admin.data) throw new Error('Réservé à l’administration.');
    const { data: sc } = await context.supabase.from('admin_scopes').select('scope').eq('user_id', context.userId);
    const { adminScope } = await import('./adminScope');
    const scope = adminScope((sc ?? []).map(s => String(s.scope)));
    if (!scope.global && !scope.countries.length) throw new Error('Réservé à l’administration.');
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { monthSeries, shareBy } = await import('./dataAnalytics');
    const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 11, 1)).toISOString();
    const all = async (table: string, cols: string, sinceCol = 'created_at') => {
      const out: Record<string, unknown>[] = [];
      for (let from = 0; from < 50000; from += 1000) {
        const { data, error } = await db.from(table as never).select(cols).gte(sinceCol, since).range(from, from + 999);
        if (error) throw new Error(`analytics ${table}: ${error.code}`);
        out.push(...((data ?? []) as Record<string, unknown>[])); if ((data ?? []).length < 1000) break;
      }
      return out;
    };
    const { data: bizRows } = await db.from('businesses').select('id,country,created_at').limit(50000);
    const biz = (bizRows ?? []).filter(b => scope.global || scope.countries.includes(String(b.country)));
    const inScope = new Set(biz.map(b => b.id)); const country = new Map(biz.map(b => [b.id, String(b.country)]));
    const own = (r: Record<string, unknown>) => scope.global || inScope.has(String(r['business_id']));
    const [profiles, records, payments, wa, ai, funnel, census] = await Promise.all([
      scope.global ? all('profiles', 'created_at') : Promise.resolve([]),
      all('records', 'business_id,kind,status,created_at,updated_at'), all('payments', 'business_id,product,amount,status,created_at'),
      scope.global ? all('whatsapp_messages', 'direction,status,created_at') : Promise.resolve([]),
      all('ai_interactions', 'business_id,feature,channel,country,created_at'), all('funnel_events', 'event,channel,country,created_at'),
      scope.global || scope.countries.includes('CI') ? all('informal_self_census', 'created_at') : Promise.resolve([]),
    ]);
    const rec = records.filter(own), pay = payments.filter(own);
    const aiRows = ai.filter(r => scope.global || scope.countries.includes(String(r['country'])));
    const fun = funnel.filter(r => scope.global || scope.countries.includes(String(r['country'])));
    const at = (r: Record<string, unknown>) => String(r['created_at'] ?? '');
    const paid = pay.filter(p => p['status'] === 'PAID');
    const formal = rec.filter(r => r['kind'] === 'formalizations');
    const s = <T extends Record<string, unknown>>(rows: T[], d: (r: T) => string = at, v?: (r: T) => number) => monthSeries(rows, d, 12, new Date(), v);
    const bizWith = (rows: Record<string, unknown>[]) => new Set(rows.map(r => String(r['business_id']))).size;
    return {
      generatedAt: new Date().toISOString(), scope: scope.global ? 'ALL' : scope.countries.join(', '),
      series: {
        signups: s(profiles), businesses: s(biz as never), dossiers: s(formal),
        proofs: s(formal.filter(r => r['status'] === 'OFFICIAL_PROOF_RECORDED'), r => String(r['updated_at'] ?? '')),
        revenue: s(paid, at, p => Number(p['amount']) || 0), payments: s(paid),
        waIn: s(wa.filter(m => m['direction'] === 'in')), waOut: s(wa.filter(m => m['direction'] === 'out')),
        ai: s(aiRows), funnel: s(fun), selfCensus: s(census),
      },
      byCountry: shareBy(biz, b => String(b.country)), revenueByProduct: shareBy(paid, p => String(p['product'] ?? ''), p => Number(p['amount']) || 0),
      aiByFeature: shareBy(aiRows, r => String(r['feature'] ?? '')).slice(0, 12), aiByChannel: shareBy(aiRows, r => String(r['channel'] ?? '')),
      funnelByEvent: shareBy(fun, r => String(r['event'] ?? '')), funnelByChannel: shareBy(fun, r => String(r['channel'] ?? '')),
      dossierStatus: shareBy(formal, r => String(r['status'] ?? '')), paymentStatus: shareBy(pay, p => String(p['status'] ?? '')),
      waFailed: wa.filter(m => m['status'] === 'failed').length,
      conversion: { businesses: biz.length, withDossier: bizWith(formal), withProof: bizWith(formal.filter(r => r['status'] === 'OFFICIAL_PROOF_RECORDED')), paying: bizWith(paid) },
    };
  });
