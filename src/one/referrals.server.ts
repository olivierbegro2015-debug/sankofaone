import type { SupabaseClient } from '@supabase/supabase-js';

/** After the referred client's first confirmed payment: mark the referral and give the referrer one free month. */
export async function rewardReferrer(db: SupabaseClient, referredId: string) {
  const { data: pay, error: readError } = await db.from('payments').select('transaction_id,amount,currency,provider_payload').eq('user_id', referredId).eq('status', 'PAID').gt('discount', 0).limit(1).maybeSingle();
  if (readError) throw new Error('Impossible de vérifier le paiement du filleul.');
  if (!pay) return;
  const { error } = await db.rpc('finalize_sankofa_payment', { p_transaction: pay.transaction_id, p_status: 'PAID', p_amount: pay.amount, p_currency: pay.currency, p_payload: pay.provider_payload });
  if (error) throw new Error('Impossible d’enregistrer la récompense du parrainage.');
}
