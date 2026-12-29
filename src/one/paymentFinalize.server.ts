// Single entry point to finalize_sankofa_payment: two states the SQL function cannot judge alone.
// 1) A refunded payment stays refunded, even if the provider notifies success again.
// 2) A TPE → PME supplement confirmed after the TPE period ended would grant nothing: it is owed back.
import { planPeriods, SUBSCRIPTION_PRODUCTS, type PayRow, type SubEvent, type SubOptions } from './payments';

type Db = { from: (t: string) => any; rpc: (name: string, args: any) => PromiseLike<{ error: { code?: string; message?: string } | null }> };
export type FinalizeArgs = { p_transaction: string; p_status: 'PENDING' | 'FAILED' | 'PAID'; p_amount: number; p_currency: string; p_payload: unknown };

/** True when this supplement would still turn the current TPE period into PME. */
export function upgradeStillApplies(rows: readonly PayRow[], now: number, opts: SubOptions): boolean {
  const pme = (list: readonly PayRow[]) => planPeriods(list, opts).filter(p => p.product === 'PME').length;
  const at = new Date(now).toISOString();
  return pme([...rows, { product: 'UPGRADE', status: 'PAID', amount: 0, created_at: at, paid_at: at } as PayRow]) > pme(rows);
}

export async function finalizeSankofaPayment(db: Db, args: FinalizeArgs, now = Date.now()): Promise<{ error: { code?: string; message?: string } | null }> {
  const { data: pay, error } = await db.from('payments').select('id, user_id, business_id, product, status, amount, currency').eq('transaction_id', args.p_transaction).maybeSingle();
  if (error) return { error };
  if (pay?.status === 'REFUNDED') return { error: null };
  if (pay && pay.product === 'UPGRADE' && args.p_status === 'PAID' && !['PAID', 'REFUND_DUE', 'CANCELLED'].includes(pay.status)
    && args.p_amount === pay.amount && args.p_currency === pay.currency) {
    const [{ subscriptionOptions }, paid, events] = await Promise.all([
      import('./subscription.server'),
      db.from('payments').select('product, status, amount, created_at, paid_at').eq('business_id', pay.business_id).eq('status', 'PAID').in('product', [...SUBSCRIPTION_PRODUCTS]).order('created_at', { ascending: false }).limit(1000),
      db.from('subscription_events').select('kind, days, created_at').eq('business_id', pay.business_id).order('created_at', { ascending: true }).limit(1000),
    ]);
    if (paid.error || events.error) return { error: paid.error ?? events.error };
    const opts = await subscriptionOptions(db);
    if (!upgradeStillApplies((paid.data ?? []) as PayRow[], now, { ...opts, events: (events.data ?? []) as SubEvent[] })) {
      const changed = await db.from('payments').update({ status: 'REFUND_DUE', provider_payload: args.p_payload, updated_at: new Date(now).toISOString() }).eq('id', pay.id).eq('status', pay.status).select('id');
      if (changed.error) return { error: changed.error };
      if (changed.data?.length) {
        const { notifyUsers } = await import('./notify.server');
        try { await notifyUsers(db as never, [pay.user_id], { title: 'Paiement à rembourser', body: `Ton supplément de ${Number(pay.amount).toLocaleString('fr-FR')} FCFA est arrivé après la fin de ton abonnement TPE. L’équipe Sankofa One te contacte pour le remboursement.`, dedupeKey: `upgrade-late:${pay.id}` }); } catch (e) { console.error('upgrade refund notify', (e as Error).message); }
      }
      return { error: null };
    }
  }
  return db.rpc('finalize_sankofa_payment', args);
}
