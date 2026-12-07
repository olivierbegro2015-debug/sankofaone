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
      <ShareCard title="IA : usages" rows={d.aiByFeature} />
      <ShareCard title="IA : canal" rows={d.aiByChannel} />
      <ShareCard title="Parcours public : étapes" rows={d.funnelByEvent} />
      <ShareCard title="Parcours public : canaux" rows={d.funnelByChannel} />
    </div>
    <button type="button" className="c5-btn secondary" onClick={exportCsv}><Download size={16} aria-hidden /> {L('Exporter les séries (CSV)')}</button>
    <p className="c5-note">{L('Chiffres calculés au')} {new Date(d.generatedAt).toLocaleString('fr-FR')}. {L('Indicateurs internes, sans données personnelles.')}</p>
  </section>;
}
