// Lot E : lecture serveur de l'abonnement d'UNE entreprise (paiements confirmés + pauses/arrêts + interrupteurs).
// Source unique pour la garde des modules, les rendez-vous experts, l'écran « Mon abonnement » et les rappels.
import { SUBSCRIPTION_PRODUCTS, subscriptionStatus, type PayRow, type SubEvent, type SubOptions } from './payments';
import { switchOn } from './switches.server';

type Db = { from: (t: string) => any };

export async function subscriptionOptions(db: Db): Promise<Omit<SubOptions, 'events'>> {
  const [stack, planChange, grace] = await Promise.all([switchOn(db, 'subscription_stacking'), switchOn(db, 'subscription_plan_change'), switchOn(db, 'subscription_grace')]);
  return { stack, planChange, graceDays: grace ? undefined : 0 } as Omit<SubOptions, 'events'>;
}

export async function loadSubscription(db: Db, businessId: string, now = Date.now()) {
  const [pays, evs, opts] = await Promise.all([
    db.from('payments').select('product,status,amount,created_at,paid_at').in('product', [...SUBSCRIPTION_PRODUCTS]).eq('business_id', businessId).order('created_at', { ascending: false }).limit(200),
    db.from('subscription_events').select('kind,days,created_at').eq('business_id', businessId).order('created_at', { ascending: true }).limit(500),
    subscriptionOptions(db),
  ]);
  // Lecture impossible : on ne conclut jamais à l'absence d'abonnement (une erreur réseau n'est pas un non-paiement).
  if (pays.error) throw new Error('subscription_read_failed');
  const rows = (pays.data ?? []) as (PayRow & { amount: number })[];
  const events = (evs.error ? [] : evs.data ?? []) as SubEvent[];
  return { rows, events, status: subscriptionStatus(rows, now, { ...opts, events }) };
}
