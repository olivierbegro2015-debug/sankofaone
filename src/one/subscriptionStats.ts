// Lot E : tableau « Abonnements et fidélisation » (calcul pur, mêmes règles que l'écran « Mon abonnement »).
// Les entreprises de test sont exclues par l'appelant ; aucune donnée personnelle, seulement des chiffres globaux.
import { SUBSCRIPTION_PRODUCTS, subscriptionStatus, type PayRow, type SubEvent, type SubOptions } from './payments';

const DAY = 864e5;
export type SubBusiness = { id: string; rows: readonly (PayRow & { amount?: number | null })[]; events: readonly SubEvent[] };
export type SubStats = {
  tpe: number; pme: number; grace: number; paused: number; stopping: number;
  revenue30: number; lost30: number;
  retention: { days: 30 | 60 | 90; cohort: number; kept: number; rate: number | null }[];
};

const paidTimes = (rows: SubBusiness['rows']) => rows.filter(r => r.status === 'PAID' && (SUBSCRIPTION_PRODUCTS as readonly string[]).includes(r.product))
  .map(r => Date.parse(r.paid_at ?? r.created_at)).filter(Number.isFinite).sort((a, b) => a - b);

export function subscriptionStats(list: readonly SubBusiness[], now = Date.now(), opts: Omit<SubOptions, 'events'> = {}): SubStats {
  const out: SubStats = { tpe: 0, pme: 0, grace: 0, paused: 0, stopping: 0, revenue30: 0, lost30: 0, retention: [] };
  const cohorts = { 30: [0, 0], 60: [0, 0], 90: [0, 0] } as Record<30 | 60 | 90, [number, number]>;
  for (const b of list) {
    const st = subscriptionStatus(b.rows, now, { ...opts, events: b.events });
    if (st.state === 'ACTIVE') { if (st.plan === 'PME') out.pme++; else out.tpe++; if (st.stopped) out.stopping++; }
    if (st.state === 'GRACE') out.grace++;
    if (st.state === 'PAUSED') out.paused++;
    for (const r of b.rows) {
      const t = Date.parse(r.paid_at ?? r.created_at);
      if (r.status === 'PAID' && (SUBSCRIPTION_PRODUCTS as readonly string[]).includes(r.product) && t > now - 30 * DAY && t <= now && String((r as { currency?: string }).currency || 'XOF').toUpperCase() === 'XOF') out.revenue30 += Number(r.amount ?? 0);
    }
    // Départ : la grâce s'est terminée dans les 30 derniers jours sans nouveau paiement.
    if (st.state === 'NONE' && st.finalExpiresAt) {
      const lost = Date.parse(st.finalExpiresAt) + (opts.graceDays ?? 3) * DAY;
      if (lost <= now && lost > now - 30 * DAY) out.lost30++;
    }
    const first = paidTimes(b.rows)[0];
    if (first === undefined) continue;
    for (const d of [30, 60, 90] as const) {
      const at = first + d * DAY;
      if (at > now) continue;
      cohorts[d][0]++;
      if (subscriptionStatus(b.rows, at, { ...opts, events: b.events }).state !== 'NONE') cohorts[d][1]++;
    }
  }
  out.retention = ([30, 60, 90] as const).map(d => ({ days: d, cohort: cohorts[d][0], kept: cohorts[d][1], rate: cohorts[d][0] ? Math.round(1000 * cohorts[d][1] / cohorts[d][0]) / 10 : null }));
  return out;
}
