import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isReferralCode, normalizeCode, sharesBusiness, REFERRAL_CLAIM_WINDOW_DAYS, referrerRole, type ReferralHistoryItem, type RewardKind } from './referrals';

// The signed-in user's referral code, role (client, partner, desk), history and pending discount.
export const myReferral = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: profile, error: e1 }, { data: rows, error: e2 }, { data: application, error: e3 }] = await Promise.all([
      supabase.from('profiles').select('referral_code').eq('id', userId).maybeSingle(),
      supabase.from('referrals').select('referrer_id, referred_id, status, created_at, rewarded_at, reward_kind').order('created_at', { ascending: false }).limit(200),
      supabase.from('partner_applications').select('status, profession').eq('user_id', userId).maybeSingle(),
    ]);
    // desk_agents has no user-facing read policy: the caller's own row only, read server-side after authentication.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: agent, error: e4 } = await supabaseAdmin.from('desk_agents').select('id').eq('user_id', userId).eq('status', 'ACTIVE').limit(1).maybeSingle();
    // Unreadable data: no « 0 invited » nor a wrong role; the card stays hidden.
    const readErr = e1 ?? e2 ?? e3 ?? e4;
    if (readErr) throw new Error(`referral read ${readErr.code}`);
    const role = referrerRole({ activeDeskAgent: Boolean(agent), application: application ?? null });
    const mine = (rows ?? []).filter(r => r.referrer_id === userId);
    const asReferred = (rows ?? []).find(r => r.referred_id === userId) ?? null;
    // History never names the referred person: date and outcome only.
    const history: ReferralHistoryItem[] = mine.slice(0, 50).map(r => ({ createdAt: r.created_at, status: r.status === 'REWARDED' ? 'REWARDED' : 'PENDING', rewardedAt: r.rewarded_at, rewardKind: (r.reward_kind as RewardKind | null) ?? (r.status === 'REWARDED' ? 'FREE_MONTH' : null) }));
    return {
      role, code: role === 'DESK' ? '' : profile?.referral_code ?? '', invited: mine.length,
      rewarded: mine.filter(r => r.status === 'REWARDED' && (r.reward_kind ?? 'FREE_MONTH') === 'FREE_MONTH').length,
      paidClients: mine.filter(r => r.status === 'REWARDED').length,
      discountPending: asReferred?.status === 'PENDING', history,
    };
  });

// Link the new account to a referrer's code (once, within a few days of sign-up, never oneself, never a public desk).
export const claimReferral = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ code: z.string().max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const code = normalizeCode(data.code);
    if (!isReferralCode(code)) return { ok: false as const, message: 'Code de parrainage invalide.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const RETRY = { ok: false as const, message: 'Vérification impossible pour le moment. Réessaie.' };
    const { data: me, error: meErr } = await supabaseAdmin.from('profiles').select('id, created_at, referral_code').eq('id', context.userId).maybeSingle();
    if (meErr) return RETRY;
    if (!me) return { ok: false as const, message: 'Profil introuvable.' };
    if (me.referral_code === code) return { ok: false as const, message: 'Tu ne peux pas utiliser ton propre code.' };
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    if (authError || !authUser.user) return { ok: false as const, message: 'Compte introuvable.' };
    if (Date.now() - Date.parse(authUser.user.created_at) > REFERRAL_CLAIM_WINDOW_DAYS * 864e5) return { ok: false as const, message: `Le code doit être saisi dans les ${REFERRAL_CLAIM_WINDOW_DAYS} jours suivant l’inscription.` };
    const { count, error: payErr } = await supabaseAdmin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', context.userId).eq('status', 'PAID');
    // Unreadable payments must not let a paying client claim a first-payment discount.
    if (payErr) return RETRY;
    if (count) return { ok: false as const, message: 'Le parrainage s’applique avant le premier paiement.' };
    const { data: referrer, error: refErr } = await supabaseAdmin.from('profiles').select('id').eq('referral_code', code).maybeSingle();
    if (refErr) return RETRY;
    if (!referrer) return { ok: false as const, message: 'Code de parrainage inconnu.' };
    const { data: mems, error: memErr } = await supabaseAdmin.from('memberships').select('user_id, business_id').in('user_id', [referrer.id, context.userId]);
    if (memErr) return RETRY;
    const of = (u: string) => (mems ?? []).filter(m => m.user_id === u).map(m => m.business_id as string);
    if (sharesBusiness(of(referrer.id), of(context.userId))) return { ok: false as const, message: 'Ce code appartient à une personne de ta propre entreprise : il ne donne pas de parrainage.' };
    const { error } = await supabaseAdmin.from('referrals').insert({ referrer_id: referrer.id, referred_id: context.userId });
    if (error) {
      if (error.code === '23505') return { ok: false as const, message: 'Un parrain est déjà enregistré pour ton compte.' };
      if (/referrer not allowed/.test(error.message)) return { ok: false as const, message: 'Ce code appartient à un guichet public : il ne donne pas de parrainage.' };
      return { ok: false as const, message: 'Enregistrement impossible.' };
    }
    return { ok: true as const };
  });
