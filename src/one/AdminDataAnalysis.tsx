import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Download } from 'lucide-react';
import { L } from './appI18n';
import { adminAnalytics, type AdminAnalytics } from './adminAnalytics.functions';
import { SeriesCard, ShareCard, daNumber } from './DataAnalysisCharts';
import { toCsv } from './dataAnalytics';
import { saveCsv } from './desk/types';
import { STATUS_LABELS } from './types';
import './dataAnalysis.css';

const SERIES: [keyof AdminAnalytics['series'], string, string?][] = [
  ['signups', 'Inscriptions'], ['businesses', 'Entreprises créées dans l’appli'], ['dossiers', 'Dossiers de création ouverts'], ['proofs', 'Preuves officielles enregistrées'],
  ['revenue', 'Encaissements', 'FCFA'], ['payments', 'Paiements réussis'], ['waIn', 'Messages WhatsApp reçus'], ['waOut', 'Messages WhatsApp envoyés'],
  ['ai', 'Questions à l’IA'], ['funnel', 'Étapes du parcours public'], ['selfCensus', 'Auto-recensements informels (CI)'],
];

/** Readable names for stored funnel events and channels (unknown codes stay as stored). */
export const FUNNEL_LABELS: Record<string, string> = {
  landing_viewed: 'Accueil vu', intent_selected: 'Besoin choisi', diagnostic_started: 'Diagnostic commencé', diagnostic_completed: 'Diagnostic terminé',
  quote_viewed: 'Devis vu', one_id_created: 'Compte créé', payment_confirmed: 'Paiement confirmé', ux_first_value_viewed: 'Premier résultat utile vu',
  ux_draft_resumed: 'Brouillon repris', ux_precheck_completed: 'Contrôle préalable terminé', ux_offer_viewed: 'Offres vues', ux_existing_demo_viewed: 'Démo entreprise existante vue',
  ux_support_requested: 'Aide demandée', ux_express_step_1: 'Création : étape 1', ux_express_step_2: 'Création : étape 2', ux_express_step_3: 'Création : étape 3',
  ux_express_step_4: 'Création : étape 4', ux_express_save_failed: 'Création : enregistrement échoué', ux_express_submit_blocked: 'Création : envoi bloqué',
  web: 'Site', whatsapp: 'WhatsApp', assistant: 'Assistant Djeli', '—': 'Non précisé',
};
const fl = (k: string) => L(FUNNEL_LABELS[k] ?? k);

export function AdminDataAnalysis() {
  const load = useServerFn(adminAnalytics);
  const [d, setD] = useState<AdminAnalytics | null>(null); const [err, setErr] = useState('');
  useEffect(() => { void load().then(setD).catch(e => setErr(e instanceof Error ? e.message : 'Lecture impossible.')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <p className="c5-note">{L(err)}</p>;
  if (!d) return <p className="c5-note">{L('Calcul des analyses…')}</p>;
  const exportCsv = () => {
    const months = d.series.signups.map(m => m.month);
    saveCsv(`sankofa-one-analyse-${d.generatedAt.slice(0, 10)}.csv`, toCsv([['Indicateur', ...months], ...SERIES.map(([k, t]) => [t, ...d.series[k].map(p => p.value)])]));
  };
  const c = d.conversion; const pct = (a: number) => c.businesses ? `${String(Math.round((a / c.businesses) * 1000) / 10).replace('.', ',')} %` : '—';
  return <section aria-labelledby="da-title" data-testid="admin-data-analysis">
    <h2 id="da-title" className="c5-panel-title">{L('Analyse de données')} · {L('12 derniers mois')} · {d.scope === 'ALL' ? L('tous pays') : d.scope}</h2>
    <div className="da-kpis">
      <div><b>{daNumber(c.businesses)}</b><small>{L('Entreprises suivies')}</small></div>
      <div><b>{pct(c.withDossier)}</b><small>{L('ont ouvert un dossier')}</small></div>
      <div><b>{pct(c.withProof)}</b><small>{L('ont une preuve officielle')}</small></div>
      <div><b>{pct(c.paying)}</b><small>{L('ont payé')}</small></div>
      <div><b>{daNumber(d.waFailed)}</b><small>{L('messages WhatsApp en échec')}</small></div>
    </div>
    <div className="da-grid">{SERIES.map(([k, t, u]) => <SeriesCard key={k} title={t} series={d.series[k]} unit={u ?? ""} />)}</div>
    <div className="da-grid">
      <ShareCard title="Entreprises par pays" rows={d.byCountry} />
      <ShareCard title="Encaissements par offre" rows={d.revenueByProduct} unit="FCFA" />
      <ShareCard title="Dossiers par étape" rows={d.dossierStatus} label={k => L(STATUS_LABELS[k] ?? k)} />
      <ShareCard title="Paiements par statut" rows={d.paymentStatus} />
      <ShareCard title="IA : usages" label={fl} rows={d.aiByFeature} />
      <ShareCard title="IA : canal" label={fl} rows={d.aiByChannel} />
      <ShareCard title="Parcours public : étapes" label={fl} rows={d.funnelByEvent} />
      <ShareCard title="Parcours public : canaux" label={fl} rows={d.funnelByChannel} />
    </div>
    <button type="button" className="c5-btn secondary" onClick={exportCsv}><Download size={16} aria-hidden /> {L('Exporter les séries (CSV)')}</button>
    <p className="c5-note">{L('Chiffres calculés au')} {new Date(d.generatedAt).toLocaleString('fr-FR')}. {L('Indicateurs internes, sans données personnelles.')}</p>
  </section>;
}
