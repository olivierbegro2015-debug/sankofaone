import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isReferralCode, normalizeCode, REFERRAL_CLAIM_WINDOW_DAYS } from './referrals';

// The signed-in user's referral code, referred friends and pending discount.
export const myReferral = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from('profiles').select('referral_code').eq('id', userId).maybeSingle();
    const { data: rows } = await supabase.from('referrals').select('referrer_id, referred_id, status');
    const mine = (rows ?? []).filter(r => r.referrer_id === userId);
    const asReferred = (rows ?? []).find(r => r.referred_id === userId) ?? null;
    return { code: profile?.referral_code ?? '', invited: mine.length, rewarded: mine.filter(r => r.status === 'REWARDED').length, discountPending: asReferred?.status === 'PENDING' };
  });

// Link the new account to a referrer's code (once, within a few days of sign-up, never oneself).
export const claimReferral = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const code = normalizeCode(data.code);
    if (!isReferralCode(code)) return { ok: false as const, message: 'Code de parrainage invalide.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: me } = await supabaseAdmin.from('profiles').select('id, created_at, referral_code').eq('id', context.userId).maybeSingle();
    if (!me) return { ok: false as const, message: 'Profil introuvable.' };
    if (me.referral_code === code) return { ok: false as const, message: 'Vous ne pouvez pas utiliser votre propre code.' };
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    if (authError || !authUser.user) return { ok: false as const, message: 'Compte introuvable.' };
    if (Date.now() - Date.parse(authUser.user.created_at) > REFERRAL_CLAIM_WINDOW_DAYS * 864e5) return { ok: false as const, message: `Le code doit être saisi dans les ${REFERRAL_CLAIM_WINDOW_DAYS} jours suivant l’inscription.` };
    const { count } = await supabaseAdmin.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', context.userId).eq('status', 'PAID');
    if (count) return { ok: false as const, message: 'Le parrainage s’applique avant le premier paiement.' };
    const { data: referrer } = await supabaseAdmin.from('profiles').select('id').eq('referral_code', code).maybeSingle();
    if (!referrer) return { ok: false as const, message: 'Code de parrainage inconnu.' };
    const { error } = await supabaseAdmin.from('referrals').insert({ referrer_id: referrer.id, referred_id: context.userId });
    if (error) return { ok: false as const, message: error.code === '23505' ? 'Un parrain est déjà enregistré pour votre compte.' : 'Enregistrement impossible.' };
    return { ok: true as const };
  });
