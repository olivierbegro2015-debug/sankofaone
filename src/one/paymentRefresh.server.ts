// Owner-triggered re-check of their own pending payments for one business (on « Mon abonnement »), so a missed
// provider webhook does not leave a paid subscription waiting. Only the provider's answer changes the base.
type Row = { transaction_id: string; provider: string | null; provider_payload?: { wave_session_id?: string; joonapay_uuid?: string } | null };

export async function refreshOwnPendingPayments(userId: string, businessId: string, nowMs = Date.now()) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin as never as { from: (t: string) => any; rpc: (fn: string, a: Record<string, unknown>) => any };
  const { data, error } = await db.from('payments').select('transaction_id, provider, provider_payload')
    .eq('user_id', userId).eq('business_id', businessId).eq('status', 'PENDING')
    .gte('created_at', new Date(nowMs - 7 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(3);
  if (error) return { checked: 0, paid: 0 };
  let checked = 0, paid = 0;
  for (const row of (data ?? []) as Row[]) {
    let r: string = 'SKIPPED';
    if (row.provider === 'wave') {
      const { waveConfig, applyWaveTransaction } = await import('./wave.server');
      const cfg = waveConfig();
      if (cfg) r = await applyWaveTransaction(db, cfg, row);
    } else if (row.provider === 'cinetpay') {
      const { cinetpayConfig, applyCinetpayPayment } = await import('./cinetpay.server');
      const cfg = cinetpayConfig();
      if (cfg) r = await applyCinetpayPayment(db as never, cfg, row.transaction_id);
    } else if (row.provider === 'joonapay' && row.provider_payload?.joonapay_uuid) {
      const { joonapayConfig, applyJoonapayPayment } = await import('./joonapay.server');
      const cfg = joonapayConfig();
      if (cfg) r = await applyJoonapayPayment(db as never, cfg, row.provider_payload.joonapay_uuid);
    }
    if (r !== 'SKIPPED' && r !== 'NO_REFERENCE') checked++;
    if (r === 'PAID') paid++;
  }
  return { checked, paid };
}
