// Lot E : lecture serveur de l'abonnement d'UNE entreprise (paiements confirmés + pauses/arrêts + interrupteurs).
// Source unique pour la garde des modules, les rendez-vous experts, l'écran « Mon abonnement » et les rappels.
import { ANNUAL_DAYS, SUBSCRIPTION_PRODUCTS, subscriptionStatus, type PayRow, type SubEvent, type SubOptions } from './payments';
import { switchOn } from './switches.server';

type Db = { from: (t: string) => any };

export async function subscriptionOptions(db: Db): Promise<Omit<SubOptions, 'events'>> {
  const [stack, planChange, grace] = await Promise.all([switchOn(db, 'subscription_stacking'), switchOn(db, 'subscription_plan_change'), switchOn(db, 'subscription_grace')]);
  return { stack, planChange, ...(grace ? {} : { graceDays: 0 }) };
}

/** Every row of a query, page by page; a read error is returned as such (never a partial list). */
async function allRows(build: () => any): Promise<{ data: any[] | null; error: unknown }> {
  const data: any[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data: page, error } = await build().range(from, from + 999);
    if (error) return { data: null, error };
    data.push(...(page ?? []));
    if ((page ?? []).length < 1000) break;
  }
  return { data, error: null };
}

export async function loadSubscription(db: Db, businessId: string, now = Date.now()) {
  const cols = 'product,status,amount,created_at,paid_at';
  const [paid, recent, evs, opts] = await Promise.all([
    // Tous les paiements confirmés comptent pour les droits : de nombreuses tentatives non payées ne doivent jamais les faire disparaître.
    // Lus par pages de 1000 (plafond de l'API) : la date de fin compte toutes les lignes.
    allRows(() => db.from('payments').select(cols).in('product', [...SUBSCRIPTION_PRODUCTS]).eq('business_id', businessId).eq('status', 'PAID').order('created_at', { ascending: false }).order('id')),
    db.from('payments').select(cols).in('product', [...SUBSCRIPTION_PRODUCTS]).eq('business_id', businessId).order('created_at', { ascending: false }).limit(50), // tentatives récentes (en attente, échouées…)
    allRows(() => db.from('subscription_events').select('kind,days,created_at').eq('business_id', businessId).order('created_at', { ascending: true }).order('id')),
    subscriptionOptions(db),
  ]);
  // Lecture impossible (paiements OU pauses/arrêts) : on ne conclut jamais, ni à l'absence d'abonnement, ni à un accès calculé sans les pauses.
  if (paid.error || recent.error || evs.error) throw new Error('subscription_read_failed');
  const rows = [...(paid.data ?? []), ...((recent.data ?? []) as { status: string }[]).filter(r => r.status !== 'PAID')].sort((a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at)) as (PayRow & { amount: number })[];
  const events = (evs.data ?? []) as SubEvent[];
  return { rows, events, status: subscriptionStatus(rows, now, { ...opts, events }) };
}

/**
 * Lot E : rappels J-7, J-3, J-1, J0 et J+3 (application + e-mail), une seule fois par jalon et par fin d'abonnement
 * (clé de déduplication). Rien pendant une pause, ni après un arrêt demandé par le dirigeant. Pas de WhatsApp :
 * aucun modèle Meta approuvé pour l'abonnement.
 */
export async function runSubscriptionReminders(db: Db & { rpc?: unknown }, nowMs = Date.now()) {
  const out = { checked: 0, sent: 0, errors: 0, skipped: '' };
  if (!await switchOn(db, 'subscription_reminders')) return { ...out, skipped: 'switch_off' };
  const { dueReminder, subscriptionReminderText } = await import('./payments');
  const { notifyUsers } = await import('./notify.server');
  const { sendActivityEmail } = await import('./email/activityEmails.server');
  // An annual plan paid almost a year ago must still be reminded: look back one annual period plus the reminders after expiry.
  const since = new Date(nowMs - (ANNUAL_DAYS + 45) * 864e5).toISOString();
  const { data, error } = await allRows(() => db.from('payments').select('business_id').in('product', [...SUBSCRIPTION_PRODUCTS]).eq('status', 'PAID').gte('created_at', since).not('business_id', 'is', null).order('id'));
  if (error) throw new Error('subscription reminder candidates read failed');
  const bids = [...new Set(((data ?? []) as { business_id: string }[]).map(r => r.business_id))];
  const opts = await subscriptionOptions(db);
  // No cap on companies: every candidate is checked each run, 10 at a time (dedupe keys keep one reminder per milestone).
  const one = async (bid: string) => {
    out.checked++;
    try {
      const [pays, evs, biz, owners] = await Promise.all([
        allRows(() => db.from('payments').select('product,status,created_at,paid_at').in('product', [...SUBSCRIPTION_PRODUCTS]).eq('business_id', bid).eq('status', 'PAID').order('id')),
        allRows(() => db.from('subscription_events').select('kind,days,created_at').eq('business_id', bid).order('id')),
        db.from('businesses').select('name,country,is_test').eq('id', bid).maybeSingle(),
        db.from('memberships').select('user_id').eq('business_id', bid).eq('role', 'OWNER'),
      ]);
      if (pays.error || evs.error || biz.error || owners.error) throw new Error('read failed');
      if (!biz.data || biz.data.is_test) return;
      const status = subscriptionStatus(pays.data ?? [], nowMs, { ...opts, events: evs.data ?? [] });
      if (status.stopped || status.state === 'PAUSED') return;
      const m = dueReminder(status.finalExpiresAt, nowMs);
      if (m === null || !status.finalExpiresAt) return;
      if (m === -3 && status.state !== 'NONE') return;
      const country = String(biz.data.country ?? 'CI');
      const t = subscriptionReminderText(m, String(biz.data.name ?? ''), new Date(status.finalExpiresAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
      const key = `sub:${bid}:${status.finalExpiresAt.slice(0, 10)}:${m}`;
      const userIds = ((owners.data ?? []) as { user_id: string }[]).map(o => String(o.user_id));
      const fresh = await notifyUsers(db as never, userIds, { businessId: bid, title: t.title, body: t.body, dedupeKey: key });
      for (const userId of fresh) await sendActivityEmail(db as never, { userId, businessId: bid, country, kind: 'action_reminder', key: `${key}:${userId}`.slice(0, 200), vars: { company: String(biz.data.name ?? ''), title: t.title, body: t.body } });
      if (fresh.length) out.sent++;
    } catch (e) { out.errors++; console.error('subscription reminder', bid, (e as Error).message); }
  };
  for (let i = 0; i < bids.length; i += 10) await Promise.all(bids.slice(i, i + 10).map(one));
  return out;
}
