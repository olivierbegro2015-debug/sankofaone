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
