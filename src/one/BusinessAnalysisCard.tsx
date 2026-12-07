import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { L } from './appI18n';
import type { Workspace } from './types';
import { businessAnalysis, toCsv } from './dataAnalytics';
import { SeriesCard, ShareCard, daNumber } from './DataAnalysisCharts';
import { saveCsv } from './desk/types';
import './dataAnalysis.css';

/** Entrepreneur data analysis: income, expenses, margin, trend, next-month estimate and client concentration. */
export function BusinessAnalysisCard({ workspace }: { workspace: Workspace }) {
  const a = useMemo(() => businessAnalysis(workspace.journal ?? [], workspace.records), [workspace]);
  const pct = (n: number | null) => n === null ? '—' : `${String(n).replace('.', ',')} %`;
  const exportCsv = () => saveCsv(`analyse-${workspace.business.name || 'entreprise'}.csv`, toCsv([['Mois', 'Recettes', 'Dépenses', 'Marge', 'Marge %'], ...a.months.map(m => [m.month, m.income, m.expenses, m.margin, m.marginPct])]));
  return <section className="ins-card ins-wide" data-testid="business-analysis">
    <header><div><h2>{L('Analyse de mon activité')}</h2><p>{L(a.source === 'LEDGER' ? 'Calculée sur mes écritures validées (12 mois)' : 'Calculée sur mes factures (12 mois) : ajoute tes dépenses pour voir ta marge')}</p></div></header>
    <div className="da-kpis">
      <div><b>{daNumber(a.totalIncome)} FCFA</b><small>{L('Recettes')}</small></div>
      <div><b>{daNumber(a.totalExpenses)} FCFA</b><small>{L('Dépenses')}</small></div>
      <div><b>{daNumber(a.margin)} FCFA</b><small>{L('Marge')} · {pct(a.marginPct)}</small></div>
      <div><b>{pct(a.incomeGrowth)}</b><small>{L('Évolution du dernier mois')}</small></div>
      <div><b>{daNumber(a.forecastIncome)} FCFA</b><small>{L('Recettes estimées le mois prochain')}</small></div>
      <div><b>{daNumber(a.averageInvoice)} FCFA</b><small>{L('Facture moyenne')}</small></div>
    </div>
    <div className="da-grid">
      <SeriesCard title="Recettes" series={a.months.map(m => ({ month: m.month, value: m.income }))} unit="FCFA" />
      <SeriesCard title="Dépenses" series={a.months.map(m => ({ month: m.month, value: m.expenses }))} unit="FCFA" />
      <SeriesCard title="Marge" series={a.months.map(m => ({ month: m.month, value: m.margin }))} unit="FCFA" />
      <ShareCard title="Mes meilleurs clients" rows={a.topClients} unit="FCFA" />
    </div>
    {a.topClientShare >= 50 && <p className="da-empty">{L('Attention : un seul client fait plus de la moitié de ton chiffre.')}</p>}
    <p className="da-empty">{L('Estimation = moyenne des 3 derniers mois. Ce n’est ni une promesse ni un état financier.')}</p>
    <button type="button" className="c5-btn secondary" onClick={exportCsv}><Download size={16} aria-hidden /> {L('Exporter (CSV)')}</button>
  </section>;
}
