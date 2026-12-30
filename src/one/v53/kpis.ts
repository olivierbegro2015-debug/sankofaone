// V5.3 § 9.1 — honest KPIs: every rate shows its numerator and denominator, tests are excluded upstream, and small
// groups are masked so nobody can be re-identified (UX-044). Pure and deterministic.
export const V53_KPI_VERSION = 'V53-KPI-2026-11-12';
export const MIN_GROUP = 5;

export type KpiEvent = { correlation_id: string; event: string; is_test: boolean };
export type KpiPrecheck = { record_id: string; state: string; created_at: string };
export type Kpi = { id: string; label: string; definition: string; numerator: number | null; denominator: number | null; value: number | null; masked: boolean };

const kpi = (id: string, label: string, definition: string, num: number, den: number): Kpi => {
  const masked = den < MIN_GROUP;
  return { id, label, definition, numerator: masked ? null : num, denominator: masked ? null : den, value: masked || !den ? null : Math.round((num / den) * 1000) / 10, masked };
};

export function v53Kpis(input: { events: KpiEvent[]; prechecks: KpiPrecheck[]; followups?: { milestone: string; active: boolean }[] }): Kpi[] {
  const ev = input.events.filter(e => !e.is_test);
  const ids = (...names: string[]) => new Set(ev.filter(e => names.includes(e.event)).map(e => e.correlation_id));
  const first = new Map<string, KpiPrecheck>();
  for (const p of [...input.prechecks].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (!first.has(p.record_id)) first.set(p.record_id, p);
  const firstRuns = [...first.values()];
  const d30 = (input.followups ?? []).filter(f => f.milestone === 'D30');
  return [
    kpi('activation_j0', 'Activation J0', 'Sessions ayant vu un premier résultat utile / sessions ayant vu l’accueil', ids('ux_first_value_viewed').size, ids('landing_viewed').size),
    kpi('diagnostic_completion', 'Complétion du diagnostic', 'Diagnostics terminés / diagnostics commencés', ids('diagnostic_completed').size, ids('diagnostic_started').size),
    kpi('precheck_ready', 'Dossiers PreCheck prêts', 'Premiers PreCheck « prêt à transmettre » / premiers PreCheck terminés', firstRuns.filter(p => p.state === 'READY_INTERNAL').length, firstRuns.length),
    kpi('paid_conversion', 'Conversion payante', 'Paiements confirmés / parcours ayant vu une offre ou un devis', ids('payment_confirmed').size, ids('quote_viewed', 'ux_offer_viewed').size),
    kpi('proven_formalization', 'Formalisation prouvée', 'Preuves officielles vérifiées par l’équipe / dossiers envoyés', ids('official_proof_verified').size, ids('dossier_submitted').size),
    kpi('retention_30d', 'Rétention à 30 jours', 'Entreprises ayant utilisé un outil à J30 / entreprises suivies à J30', d30.filter(f => f.active).length, d30.length),
  ];
}

// Cahier du 17 décembre, KPI-02 et KPI-03 : activation 24 h et retour entre J22 et J28, sur des actions réelles
// confirmées par le serveur (jamais des pages vues, des brouillons, des annulations ou des comptes d'essai).
export type ActivationBusiness = { id: string; created_at: string; onboarding_channel: string | null; is_test: boolean | null };
export type RealAction = { business_id: string; at: string };
export type ActionSources = {
  carnet: { id: string; business_id: string; kind: string; recorded_at: string; cancels_id: string | null }[];
  book: { business_id: string; recorded_at: string; corrects_id: string | null }[];
  audit: { business_id: string; action: string; created_at: string }[];
};

/** Audit actions that record a finished operation: a validated record, a submitted dossier, a signed document. */
export const REAL_AUDIT_ACTION = /(_APPROVED|^FORMALIZATION_IN_REVIEW|^DOCUMENT_SIGNED|^FNE_INVOICE_SIGNED)$/;

export function realActions(s: ActionSources): RealAction[] {
  const cancelled = new Set(s.carnet.filter(o => o.kind === 'CANCEL' && o.cancels_id).map(o => o.cancels_id));
  return [
    // The opening balance is setup, not activity; a cancelled operation and its cancellation do not count.
    ...s.carnet.filter(o => o.kind !== 'OPENING' && o.kind !== 'CANCEL' && !cancelled.has(o.id)).map(o => ({ business_id: o.business_id, at: o.recorded_at })),
    ...s.book.filter(e => !e.corrects_id).map(e => ({ business_id: e.business_id, at: e.recorded_at })),
    ...s.audit.filter(a => REAL_AUDIT_ACTION.test(a.action)).map(a => ({ business_id: a.business_id, at: a.created_at })),
  ];
}

const DAY = 86_400_000;
export const CHANNEL_LABEL: Record<string, string> = { web: 'site', mobile: 'mobile', whatsapp: 'WhatsApp', partner: 'guichet ou partenaire' };

/** A channel split never lets the hidden small group be recomputed from the total. */
function maskSplit(rows: Kpi[]): Kpi[] {
  if (rows.filter(r => r.masked).length !== 1) return rows;
  const next = rows.filter(r => !r.masked).sort((a, b) => (a.denominator ?? 0) - (b.denominator ?? 0))[0];
  return rows.map(r => r === next ? { ...r, numerator: null, denominator: null, value: null, masked: true } : r);
}

export function activationKpis(businesses: ActivationBusiness[], actions: RealAction[], now = Date.now()): Kpi[] {
  const times = new Map<string, number[]>();
  for (const a of actions) { const t = Date.parse(a.at); if (Number.isFinite(t)) (times.get(a.business_id) ?? times.set(a.business_id, []).get(a.business_id)!).push(t); }
  // Days after creation: day 0 is the first 24 h.
  const acted = (b: ActivationBusiness, from: number, to: number) => { const c = Date.parse(b.created_at); return (times.get(b.id) ?? []).some(t => t >= c + from * DAY && t < c + to * DAY); };
  const real = businesses.filter(b => !b.is_test && Number.isFinite(Date.parse(b.created_at)));
  const observable = real.filter(b => Date.parse(b.created_at) <= now - DAY);
  const activated = observable.filter(b => acted(b, 0, 1));
  // Day 28 must be over before a company can be judged.
  const cohort = activated.filter(b => Date.parse(b.created_at) <= now - 29 * DAY);
  const retained = (b: ActivationBusiness) => acted(b, 22, 29);
  const channel = (b: ActivationBusiness) => b.onboarding_channel ?? 'non renseigné';
  const split = (id: string, label: string, definition: string, base: ActivationBusiness[], hit: (b: ActivationBusiness) => boolean) =>
    maskSplit([...new Set(base.map(channel))].sort().map(c => {
      const group = base.filter(b => channel(b) === c);
      return kpi(`${id}_${c}`, `${label} · canal ${CHANNEL_LABEL[c] ?? c}`, definition, group.filter(hit).length, group.length);
    }));
  const activation = 'Nouvelles entreprises avec une action réelle dans les 24 h / entreprises créées depuis plus de 24 h';
  const retention = 'Entreprises activées qui ont encore agi entre le 22e et le 28e jour / entreprises activées créées depuis plus de 29 jours';
  return [
    kpi('activation_24h', 'Activation en 24 h', activation, activated.length, observable.length),
    ...split('activation_24h', 'Activation en 24 h', activation, observable, b => acted(b, 0, 1)),
    kpi('retention_j22_j28', 'Retour entre J22 et J28', retention, cohort.filter(retained).length, cohort.length),
    ...split('retention_j22_j28', 'Retour entre J22 et J28', retention, cohort, retained),
  ];
}
