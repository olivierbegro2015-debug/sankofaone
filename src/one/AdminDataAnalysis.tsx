import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Download, Filter, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';
import { adminAnalytics } from './adminAnalytics.functions';
import { ANALYTICS_CHANNELS, ANALYTICS_SERIES, ANALYTICS_SHARES, adminAnalyticsCsv, adminQuarterlyCsv, defaultAnalyticsFilters, parseAnalyticsFilters, type AdminAnalytics, type AnalyticsFilters } from './adminAnalyticsRules';
import { CountrySearchSelect } from './CountrySearchSelect';
import { SeriesCard, ShareCard, daNumber } from './DataAnalysisCharts';
import { saveCsv } from './desk/types';
import { STATUS_LABELS } from './types';
import './dataAnalysis.css';
import './adminAnalyticsTerms';

export const FUNNEL_LABELS: Record<string, string> = {
  landing_viewed: 'Accueil vu', intent_selected: 'Besoin choisi', diagnostic_started: 'Diagnostic commencé', diagnostic_completed: 'Diagnostic terminé',
  quote_viewed: 'Devis vu', one_id_created: 'Compte créé', payment_confirmed: 'Paiement confirmé', ux_first_value_viewed: 'Premier résultat utile vu',
  ux_draft_resumed: 'Brouillon repris', ux_precheck_completed: 'Contrôle préalable terminé', ux_offer_viewed: 'Offres vues', ux_existing_demo_viewed: 'Démo entreprise existante vue',
  ux_support_requested: 'Aide demandée', ux_express_step_1: 'Création : étape 1', ux_express_step_2: 'Création : étape 2', ux_express_step_3: 'Création : étape 3',
  ux_express_step_4: 'Création : étape 4', ux_express_save_failed: 'Création : enregistrement échoué', ux_express_submit_blocked: 'Création : envoi bloqué',
  web: 'Site', whatsapp: 'WhatsApp', assistant: 'Assistant Djeli', '—': 'Non précisé',
};
const fl = (k: string) => L(FUNNEL_LABELS[k] ?? STATUS_LABELS[k] ?? (k === 'unknown' ? 'Canal non renseigné' : k));

export function AdminDataAnalysis() {
  const load = useServerFn(adminAnalytics);
  const [filters, setFilters] = useState<AnalyticsFilters>(() => defaultAnalyticsFilters());
  const [draft, setDraft] = useState<AnalyticsFilters>(() => defaultAnalyticsFilters());
  const [preset, setPreset] = useState('12m');
  const [d, setD] = useState<AdminAnalytics | null>(null);
  const [err, setErr] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true; setBusy(true); setErr('');
    void load({ data: filters }).then(result => { if (active) setD(result); }).catch(() => { if (active) setErr('Lecture des analyses impossible.'); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [filters, load]);
  const change = (key: keyof AnalyticsFilters, value: string) => { setDraft(v => ({ ...v, [key]: value })); setFormError(''); };
  const period = (value: string) => {
    setPreset(value); setFormError('');
    if (value === 'custom') return;
    const now = new Date(), defaults = defaultAnalyticsFilters(now);
    const start = value === '12m' ? defaults.start : new Date(now.getTime() - (value === '30d' ? 29 : 89) * 86400000).toISOString().slice(0, 10);
    setDraft(v => ({ ...v, start, end: defaults.end }));
  };
  const apply = () => { try { setFilters(parseAnalyticsFilters(draft)); setFormError(''); } catch (e) { setFormError(e instanceof Error ? e.message : 'Dates invalides.'); } };
  const dirty = JSON.stringify(draft) !== JSON.stringify(filters);
  const exportCsv = () => { if (d && !busy && !dirty && !err) saveCsv(`sankofa-one-analyse-${d.filters.start}-${d.filters.end}-${d.filters.country}-${d.filters.channel}.csv`, adminAnalyticsCsv(d, fl)); };
  const exportQuarterly = () => { if (d && !busy && !dirty && !err) saveCsv(`sankofa-one-rapport-trimestriel-${d.filters.start}-${d.filters.end}-${d.filters.country}.csv`, adminQuarterlyCsv(d, fl)); };
  const c = d?.conversion;
  const pct = (a: number) => c?.businesses ? `${String(Math.round((a / c.businesses) * 1000) / 10).replace('.', ',')} %` : '—';
  const names = Object.fromEntries([...ANALYTICS_SERIES, ...ANALYTICS_SHARES].map(([k, t]) => [k, t]));
  return <section aria-labelledby="da-title" data-testid="admin-data-analysis">
    <h2 id="da-title" className="c5-panel-title">{L('Analyse de données')}</h2>
    <form onSubmit={e => { e.preventDefault(); apply(); }}>
      <div className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CountrySearchSelect kind="filter" label={L('Pays')} value={draft.country === 'ALL' ? '' : draft.country} onChange={code => change('country', code || 'ALL')} only={d?.allowedCountries ?? []} allLabel={L('Tous les pays autorisés')} />
        <label className="c5-field">{L('Période')}<select className="c5-input" value={preset} onChange={e => period(e.target.value)}><option value="30d">{L('30 derniers jours')}</option><option value="90d">{L('90 derniers jours')}</option><option value="12m">{L('12 derniers mois')}</option><option value="custom">{L('Dates au choix')}</option></select></label>
        <label className="c5-field">{L('Du')}<input className="c5-input min-w-0 max-w-full" type="date" value={draft.start} max={draft.end} onChange={e => { change('start', e.target.value); setPreset('custom'); }} /></label>
        <label className="c5-field">{L('Au inclus (UTC)')}<input className="c5-input min-w-0 max-w-full" type="date" value={draft.end} min={draft.start} max={defaultAnalyticsFilters().end} onChange={e => { change('end', e.target.value); setPreset('custom'); }} /></label>
        <label className="c5-field">{L('Canal')}<select className="c5-input" value={draft.channel} onChange={e => change('channel', e.target.value)}>{ANALYTICS_CHANNELS.map(c => <option key={c.id} value={c.id}>{L(c.label)}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="c5-btn h-auto whitespace-normal" disabled={busy}><Filter size={16} aria-hidden />{L('Appliquer les filtres')}</Button>
        <Button type="button" variant="outline" size="icon" title={L('Réinitialiser les filtres')} aria-label={L('Réinitialiser les filtres')} disabled={busy} onClick={() => { const f = defaultAnalyticsFilters(); setDraft(f); setFilters(f); setPreset('12m'); setFormError(''); }}><RotateCcw size={16} /></Button>
        <Button type="button" variant="outline" className="c5-btn secondary h-auto whitespace-normal" disabled={!d || busy || dirty || Boolean(err)} onClick={exportCsv}><Download size={16} aria-hidden />{L('Exporter les résultats agrégés (CSV)')}</Button>
        <Button type="button" variant="outline" className="c5-btn secondary h-auto whitespace-normal" disabled={!d || busy || dirty || Boolean(err)} onClick={exportQuarterly}><Download size={16} aria-hidden />{L('Rapport trimestriel (CSV)')}</Button>
      </div>
    </form>
    {formError && <p role="alert" className="c5-note">{L(formError)}</p>}
    {err && <p role="alert" className="c5-note">{L(err)}</p>}
    {busy && <p role="status" className="c5-note">{L('Calcul des analyses…')}</p>}
    {d && !busy && !err && <>
      <p>{d.filters.start} — {d.filters.end} · {d.scope === 'ALL' ? L('tous pays') : d.scope} · {L(ANALYTICS_CHANNELS.find(c => c.id === d.filters.channel)?.label ?? '')}</p>
      {c && <div className="da-kpis">
        <div><b>{daNumber(c.businesses)}</b><small>{L('Entreprises créées sur la période')}</small></div>
        <div><b>{pct(c.withDossier)}</b><small>{L('ont ouvert un dossier')}</small></div>
        <div><b>{pct(c.withProof)}</b><small>{L('ont une preuve officielle')}</small></div>
        <div><b>{pct(c.paying)}</b><small>{L('ont payé')}</small></div>
        {!d.unavailable.includes('waFailed') && <div><b>{daNumber(d.waFailed)}</b><small>{L('messages WhatsApp en échec')}</small></div>}
      </div>}
      {!c && !d.unavailable.includes('waFailed') && <p>{L('messages WhatsApp en échec')} : {daNumber(d.waFailed)}</p>}
      <div className="da-grid">{ANALYTICS_SERIES.filter(([k]) => !d.unavailable.includes(k)).map(([k, t, u]) => <SeriesCard key={k} title={t} series={d.series[k]} unit={u ?? ''} />)}</div>
      <div className="da-grid">{ANALYTICS_SHARES.filter(([k]) => !d.unavailable.includes(k)).map(([k, t, u]) => <ShareCard key={k} title={t} rows={d[k]} label={fl} unit={u ?? ''} />)}</div>
      {d.unavailable.length > 0 && <p className="c5-note">{L('Non ventilable pour cette sélection')} : {[...new Set(d.unavailable.map(k => L(names[k] ?? (k === 'waFailed' ? 'messages WhatsApp en échec' : 'Taux de passage'))))].join(' · ')}.</p>}
      <p className="c5-note">{L('Chiffres calculés au')} {new Date(d.generatedAt).toLocaleString('fr-FR')}. {L('Indicateurs internes, sans données personnelles.')}</p>
    </>}
  </section>;
}
