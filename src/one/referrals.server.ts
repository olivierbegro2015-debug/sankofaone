import type { SupabaseClient } from '@supabase/supabase-js';
import { REFERRER_FREE_DAYS, rewardStart } from './referrals';
import { SUBSCRIPTION_DAYS } from './payments';

/** After the referred client's first confirmed payment: mark the referral and give the referrer one free month. */
export async function rewardReferrer(db: SupabaseClient, referredId: string) {
  const { data: ref } = await db.from('referrals').update({ status: 'REWARDED', rewarded_at: new Date().toISOString() }).eq('referred_id', referredId).eq('status', 'PENDING').select('id, referrer_id').maybeSingle();
  if (!ref) return; // already rewarded or no referral
  const { data: last } = await db.from('payments').select('product, created_at').eq('user_id', ref.referrer_id).eq('status', 'PAID').in('product', ['TPE', 'PME']).order('created_at', { ascending: false }).limit(1).maybeSingle();
  const start = rewardStart(new Date(), last ? new Date(last.created_at) : null, SUBSCRIPTION_DAYS);
  const product = last?.product ?? 'TPE';
  await db.from('payments').insert({ user_id: ref.referrer_id, product, amount: 0, status: 'PAID', provider: 'REFERRAL', transaction_id: `REF${ref.id.replace(/-/g, '')}`, created_at: start.toISOString() });
  await db.from('notifications').insert({ user_id: ref.referrer_id, title: 'Parrainage récompensé', body: `Votre filleul a payé sa première offre : ${REFERRER_FREE_DAYS} jours d’abonnement ${product} vous sont offerts.` });
}
