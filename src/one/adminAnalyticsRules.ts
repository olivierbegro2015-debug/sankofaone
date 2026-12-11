// Browser-safe definitions shared by filtering, presentation and aggregate-only exports.
import { z } from 'zod';
import { COUNTRIES } from './countries';
import { shareBy, toCsv } from './dataAnalytics';

export const ANALYTICS_CHANNELS = [
  { id: 'ALL', label: 'Tous les canaux' }, { id: 'web', label: 'Site' },
  { id: 'whatsapp', label: 'WhatsApp' }, { id: 'assistant', label: 'Assistant Djeli' },
  { id: 'unknown', label: 'Canal non renseigné' },
] as const;
export type AnalyticsFilters = { country: string; start: string; end: string; channel: (typeof ANALYTICS_CHANNELS)[number]['id'] };
export function defaultAnalyticsFilters(now = new Date()): AnalyticsFilters {
  return { country: 'ALL', start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)).toISOString().slice(0, 10), end: now.toISOString().slice(0, 10), channel: 'ALL' };
}
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s, 'Date invalide.');
export function parseAnalyticsFilters(input: unknown, now = new Date()): AnalyticsFilters {
  const defaults = defaultAnalyticsFilters(now);
  const result = z.object({
    country: z.string().default('ALL').refine(c => c === 'ALL' || COUNTRIES.some(p => p.code === c), 'Pays non pris en charge.'),
    start: day.default(defaults.start), end: day.default(defaults.end),
    channel: z.enum(['ALL', 'web', 'whatsapp', 'assistant', 'unknown']).default('ALL'),
  }).strict().safeParse(input ?? {});
  if (!result.success) throw new Error('Choisis un pays, un canal et des dates valides.');
  const f = result.data;
  if (f.start > f.end) throw new Error('La date de début doit précéder la date de fin.');
  if (f.end > defaults.end) throw new Error('La date de fin ne peut pas être dans le futur.');
  if (Date.parse(f.end) - Date.parse(f.start) > 3660 * 86400000) throw new Error('Choisis une période de dix ans au plus.');
  return f;
}
export function analyticsCountryScope(scope: { global: boolean; countries: string[] }, f: AnalyticsFilters) {
  if (!scope.global && !scope.countries.length) throw new Error('Réservé à l’administration.');
  if (f.country !== 'ALL' && !scope.global && !scope.countries.includes(f.country)) throw new Error('Ce pays n’est pas dans ton périmètre.');
  return f.country === 'ALL' ? scope.global ? null : scope.countries : [f.country];
}
export function inAnalyticsPeriod(date: unknown, f: AnalyticsFilters) {
  const at = Date.parse(String(date ?? ''));
  return Number.isFinite(at) && at >= Date.parse(`${f.start}T00:00:00Z`) && at < Date.parse(`${f.end}T00:00:00Z`) + 86400000;
}
export function analyticsChannel(value: unknown): string {
  const v = String(value ?? '').toLowerCase();
  return ['web', 'whatsapp', 'assistant'].includes(v) ? v : 'unknown';
}
type Row = Record<string, unknown>;
/** Amounts are never summed across currencies; a missing currency is the historical FCFA default. */
export const paymentCurrency = (r: Row) => String(r['currency'] || 'XOF').toUpperCase();
/** Real recording date of the official proof; updated_at only for older rows without it. */
export const proofDate = (r: Row) => r['official_recorded_at'] || r['updated_at'];
export type AnalyticsRows = { businesses: Row[]; profiles: Row[]; records: Row[]; proofs: Row[]; payments: Row[]; wa: Row[]; ai: Row[]; funnel: Row[]; census: Row[] };
type Pt = { month: string; value: number };
type Share = { key: string; value: number; pct: number }[];
export type AdminAnalytics = {
  generatedAt: string; scope: string; filters: AnalyticsFilters; allowedCountries: string[]; unavailable: string[];
  series: { signups: Pt[]; businesses: Pt[]; dossiers: Pt[]; proofs: Pt[]; revenue: Pt[]; payments: Pt[]; waIn: Pt[]; waOut: Pt[]; ai: Pt[]; funnel: Pt[]; selfCensus: Pt[] };
  byCountry: Share; revenueByCurrency: Share; revenueByProduct: Share; aiByFeature: Share; aiByChannel: Share; funnelByEvent: Share; funnelByChannel: Share; dossierStatus: Share; paymentStatus: Share;
  waFailed: number; conversion: { businesses: number; withDossier: number; withProof: number; paying: number } | null;
};
export const ANALYTICS_SERIES: [keyof AdminAnalytics['series'], string, string?][] = [
  ['signups', 'Inscriptions'], ['businesses', 'Entreprises créées dans l’appli'], ['dossiers', 'Dossiers de création ouverts'], ['proofs', 'Preuves officielles enregistrées'],
  ['revenue', 'Encaissements en FCFA', 'FCFA'], ['payments', 'Paiements réussis'], ['waIn', 'Messages WhatsApp reçus'], ['waOut', 'Messages WhatsApp envoyés'],
  ['ai', 'Questions à l’IA'], ['funnel', 'Étapes du parcours public'], ['selfCensus', 'Auto-recensements informels (CI)'],
];
export const ANALYTICS_SHARES: [keyof Pick<AdminAnalytics, 'byCountry' | 'revenueByCurrency' | 'revenueByProduct' | 'aiByFeature' | 'aiByChannel' | 'funnelByEvent' | 'funnelByChannel' | 'dossierStatus' | 'paymentStatus'>, string, string?][] = [
  ['byCountry', 'Entreprises par pays'], ['revenueByCurrency', 'Encaissements par devise (montants non convertis)'], ['revenueByProduct', 'Encaissements par offre', 'FCFA'], ['dossierStatus', 'Dossiers par étape'], ['paymentStatus', 'Paiements par statut'],
  ['aiByFeature', 'IA : usages'], ['aiByChannel', 'IA : canal'], ['funnelByEvent', 'Parcours public : étapes'], ['funnelByChannel', 'Parcours public : canaux'],
];

export function buildAdminAnalytics(raw: AnalyticsRows, f: AnalyticsFilters, scope: { global: boolean; countries: string[] }, now = new Date()): AdminAnalytics {
  const countries = analyticsCountryScope(scope, f);
  const countryOK = (c: unknown) => countries === null || countries.includes(String(c));
  const knownBusinesses = raw.businesses.filter(r => countryOK(r['country']));
  const ids = new Set(knownBusinesses.map(r => String(r['id'])));
  const own = (r: Row) => countries === null || ids.has(String(r['business_id']));
  const channelOK = (c: unknown) => f.channel === 'ALL' || analyticsChannel(c) === f.channel;
  const untracked = f.channel === 'ALL' || f.channel === 'unknown';
  const globalRows = countries === null;
  const unavailable = [...(!globalRows ? ['signups', 'waIn', 'waOut', 'waFailed'] : []), ...(!untracked ? ['signups', 'businesses', 'dossiers', 'proofs', 'revenue', 'payments', 'byCountry', 'revenueByProduct', 'dossierStatus', 'paymentStatus', 'conversion'] : []), ...(!['ALL', 'whatsapp'].includes(f.channel) ? ['waIn', 'waOut', 'waFailed'] : [])];
  const period = (r: Row) => inAnalyticsPeriod(r['created_at'], f);
  const biz = untracked ? knownBusinesses.filter(period) : [];
  const profiles = globalRows && untracked ? raw.profiles.filter(period) : [];
  const rec = untracked ? raw.records.filter(r => own(r) && period(r) && r['kind'] === 'formalizations') : [];
  const proofs = untracked ? raw.proofs.filter(r => own(r) && r['kind'] === 'formalizations' && r['status'] === 'OFFICIAL_PROOF_RECORDED' && inAnalyticsPeriod(proofDate(r), f)) : [];
  const pay = untracked ? raw.payments.filter(r => own(r) && period(r)) : [];
  const paid = untracked ? raw.payments.filter(r => own(r) && r['status'] === 'PAID' && inAnalyticsPeriod(r['paid_at'] ?? r['created_at'], f)) : [];
  const wa = globalRows && ['ALL', 'whatsapp'].includes(f.channel) ? raw.wa.filter(period) : [];
  const ai = raw.ai.filter(r => countryOK(r['country']) && channelOK(r['channel']) && period(r));
  const funnel = raw.funnel.filter(r => countryOK(r['country']) && channelOK(r['channel']) && period(r));
  const census = raw.census.filter(r => countryOK('CI') && channelOK(r['channel']) && period(r));
  const start = new Date(`${f.start.slice(0, 7)}-01T00:00:00Z`), end = new Date(`${f.end.slice(0, 7)}-01T00:00:00Z`);
  const months: string[] = [];
  for (let t = new Date(start); t <= end; t.setUTCMonth(t.getUTCMonth() + 1)) months.push(t.toISOString().slice(0, 7));
  const series = (rows: Row[], date = 'created_at', val: (r: Row) => number = () => 1): Pt[] => months.map(month => ({ month, value: rows.filter(r => String(r[date] ?? '').slice(0, 7) === month).reduce((s, r) => s + val(r), 0) }));
  const paidXof = paid.filter(r => paymentCurrency(r) === 'XOF');
  const paidRows = paidXof.map(r => ({ ...r, paid_date: r['paid_at'] ?? r['created_at'] }));
  const cohort = new Set(biz.map(r => String(r['id'])));
  const countCohort = (rows: Row[]) => new Set(rows.map(r => String(r['business_id'])).filter(id => cohort.has(id))).size;
  return {
    generatedAt: now.toISOString(), scope: countries === null ? 'ALL' : countries.join(', '), filters: f,
    allowedCountries: scope.global ? COUNTRIES.map(c => c.code) : scope.countries, unavailable: [...new Set(unavailable)],
    series: { signups: series(profiles), businesses: series(biz), dossiers: series(rec), proofs: series(proofs.map(r => ({ ...r, proof_date: proofDate(r) })), 'proof_date'), revenue: series(paidRows, 'paid_date', r => Number(r['amount']) || 0), payments: series(paid.map(r => ({ ...r, paid_date: r['paid_at'] ?? r['created_at'] })), 'paid_date'), waIn: series(wa.filter(r => r['direction'] === 'in')), waOut: series(wa.filter(r => r['direction'] === 'out')), ai: series(ai), funnel: series(funnel), selfCensus: series(census) },
    byCountry: shareBy(biz, r => String(r['country'])), revenueByCurrency: shareBy(paid, paymentCurrency, r => Number(r['amount']) || 0), revenueByProduct: shareBy(paidXof, r => String(r['product'] ?? ''), r => Number(r['amount']) || 0),
    aiByFeature: shareBy(ai, r => String(r['feature'] ?? '')), aiByChannel: shareBy(ai, r => analyticsChannel(r['channel'])), funnelByEvent: shareBy(funnel, r => String(r['event'] ?? '')), funnelByChannel: shareBy(funnel, r => analyticsChannel(r['channel'])), dossierStatus: shareBy(rec, r => String(r['status'] ?? '')), paymentStatus: shareBy(pay, r => String(r['status'] ?? '')),
    waFailed: wa.filter(r => r['status'] === 'failed').length, conversion: untracked ? { businesses: biz.length, withDossier: countCohort(rec), withProof: countCohort(proofs), paying: countCohort(paid) } : null,
  };
}

/** One export of all returned aggregates, never raw rows; text cells cannot execute spreadsheet formulas. */
export function adminAnalyticsCsv(d: AdminAnalytics, label: (key: string) => string = k => k) {
  const rows: (string | number | null)[][] = [['Type', 'Indicateur', 'Groupe', 'Valeur', 'Unité', 'Part (%)', 'Début (UTC)', 'Fin (UTC incluse)', 'Pays autorisés', 'Canal', 'Calculé le (UTC)']];
  const add = (type: string, indicator: string, group: string, value: number | null, unit = '', pct: number | null = null) => rows.push([type, label(indicator), label(group), value, unit, pct, d.filters.start, d.filters.end, d.scope, d.filters.channel, d.generatedAt]);
  for (const [key, title, unit] of ANALYTICS_SERIES) if (!d.unavailable.includes(key)) for (const p of d.series[key]) add('Série', title, p.month, p.value, unit);
  for (const [key, title, unit] of ANALYTICS_SHARES) if (!d.unavailable.includes(key)) for (const p of d[key]) add('Répartition', title, p.key, p.value, unit, p.pct);
  if (d.conversion) for (const [key, title] of [['businesses', 'Entreprises créées sur la période'], ['withDossier', 'ont ouvert un dossier'], ['withProof', 'ont une preuve officielle'], ['paying', 'ont payé']] as const) add('Total', title, '', d.conversion[key]);
  if (!d.unavailable.includes('waFailed')) add('Total', 'messages WhatsApp en échec', '', d.waFailed);
  const titles = Object.fromEntries([...ANALYTICS_SERIES, ...ANALYTICS_SHARES].map(([k, title]) => [k, title]));
  for (const key of d.unavailable) add('Non ventilable', titles[key] ?? (key === 'waFailed' ? 'messages WhatsApp en échec' : 'Taux de passage'), '', null);
  return '\uFEFF' + toCsv(rows.map(row => row.map(cell => {
    if (typeof cell !== 'string') return cell;
    const text = cell.replace(/\r/g, '\n');
    return /^[\s]*[=+@-]|^[\t\n]/.test(text) ? `'${text}` : text;
  })));
}

/** « 2026-11 » → « 2026-T4 ». */
export const quarterOf = (month: string) => `${month.slice(0, 4)}-T${Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1}`;

/** Totaux trimestriels d'une série mensuelle ; un trimestre sans ses 3 mois sur la période est marqué incomplet. */
export function quarterTotals(series: readonly { month: string; value: number }[]) {
  const by = new Map<string, { quarter: string; value: number; months: Set<string> }>();
  for (const p of series) { const q = quarterOf(p.month); const x = by.get(q) ?? { quarter: q, value: 0, months: new Set<string>() }; x.value += p.value; x.months.add(p.month); by.set(q, x); }
  return [...by.values()].map(x => ({ quarter: x.quarter, value: x.value, complete: x.months.size === 3 }));
}

/** Rapport trimestriel (point 135) : mêmes séries agrégées que l'analyse, regroupées par trimestre, sans donnée personnelle. */
export function adminQuarterlyCsv(d: AdminAnalytics, label: (key: string) => string = k => k) {
  const rows: (string | number)[][] = [[label('Indicateur'), label('Trimestre'), label('Valeur'), label('Unité'), label('Trimestre complet'), label('Pays autorisés'), label('Canal')]];
  for (const [key, title, unit] of ANALYTICS_SERIES) if (!d.unavailable.includes(key))
    for (const q of quarterTotals(d.series[key])) {
      const year = Number(q.quarter.slice(0, 4)), quarter = Number(q.quarter.slice(-1));
      const start = new Date(Date.UTC(year, (quarter - 1) * 3, 1)).toISOString().slice(0, 10);
      const end = new Date(Date.UTC(year, quarter * 3, 0)).toISOString().slice(0, 10);
      const complete = q.complete && d.filters.start <= start && d.filters.end >= end;
      rows.push([label(title), q.quarter, q.value, unit ?? '', label(complete ? 'oui' : 'non (période partielle)'), d.scope, d.filters.channel]);
    }
  return '\uFEFF' + toCsv(rows.map(row => row.map(cell => typeof cell === 'string' && /^[\s]*[=+@-]|^[\t\n]/.test(cell) ? `'${cell}` : cell)));
}
