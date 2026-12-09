import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { L } from './appI18n';
import type { Workspace } from './types';
import { businessAnalysis, monthlyReport, productMargins, repaymentCapacity, toCsv } from './dataAnalytics';
import { deadlines, receivables } from './insights';
import { stockSummary } from './businessTools';
import { SeriesCard, ShareCard, daNumber } from './DataAnalysisCharts';
import { saveCsv } from './desk/types';
import './dataAnalysis.css';

/** Entrepreneur data analysis: income, expenses, margin, trend, next-month estimate and client concentration. */
export function BusinessAnalysisCard({ workspace }: { workspace: Workspace }) {
  const a = useMemo(() => businessAnalysis(workspace.journal ?? [], workspace.records), [workspace]);
  const products = useMemo(() => productMargins(workspace.records), [workspace]);
  const report = useMemo(() => monthlyReport({ months: a.months, receivables: receivables(workspace.records), deadlines: deadlines(workspace.records), lowStock: stockSummary(workspace.records.filter(r => r.kind === 'registry')).low.map(i => i.name) }), [a, workspace]);
  const [loan, setLoan] = useState({ amount: '', rate: '', term: '12' });
  const cap = repaymentCapacity(a.months, loan.amount ? { amount: Number(loan.amount), annualRatePct: Number(loan.rate) || 0, termMonths: Number(loan.term) || 0 } : undefined);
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
    <div className="da-report" data-testid="monthly-report">
      <h3>{L('Mon rapport du mois')} {report.month && <small>· {report.month}</small>}</h3>
      <div className="da-kpis">
        <div><b>{daNumber(report.income)} FCFA</b><small>{L('Recettes')}</small></div>
        <div><b>{daNumber(report.expenses)} FCFA</b><small>{L('Dépenses')}</small></div>
        <div><b>{daNumber(report.margin)} FCFA</b><small>{L('Marge')}</small></div>
        <div><b>{daNumber(report.overdueTotal)} FCFA</b><small>{L('Impayés en retard')}</small></div>
      </div>
      <ul>{report.points.map(p => <li key={p}>{L(p)}</li>)}</ul>
    </div>
    {products.length > 0 && <div className="da-report" data-testid="product-margins">
      <h3>{L('Ce qui me rapporte le plus')}</h3>
      <ul className="da-products">{products.map(p => <li key={p.label}><span>{p.label}</span><b>{daNumber(p.sales)} FCFA</b><small>{p.margin === null ? L('Marge inconnue : ajoute le prix d’achat dans ton stock') : `${L('Marge')} ${daNumber(p.margin)} FCFA · ${pct(p.marginPct)}`}</small></li>)}</ul>
    </div>}
    <div className="da-report" data-testid="repayment-capacity">
      <h3>{L('Combien puis-je rembourser chaque mois ?')}</h3>
      <p><b>{daNumber(cap.maxInstalment)} FCFA</b> {L('par mois au maximum (un tiers de ma marge moyenne des 6 derniers mois).')}</p>
      <div className="da-loan">
        <label className="c5-field">{L('Montant du prêt (FCFA)')}<input inputMode="numeric" value={loan.amount} onChange={e => setLoan({ ...loan, amount: e.target.value.replace(/\D/g, '') })} /></label>
        <label className="c5-field">{L('Taux annuel (%)')}<input inputMode="decimal" value={loan.rate} onChange={e => setLoan({ ...loan, rate: e.target.value.replace(/[^\d.]/g, '') })} /></label>
        <label className="c5-field">{L('Durée (mois)')}<input inputMode="numeric" value={loan.term} onChange={e => setLoan({ ...loan, term: e.target.value.replace(/\D/g, '') })} /></label>
      </div>
      {cap.instalment !== null && <p>{L('Mensualité')} : <b>{daNumber(cap.instalment)} FCFA</b> · {L(cap.affordable ? 'Supportable avec ma marge actuelle.' : 'Trop lourde pour ma marge actuelle.')}</p>}
      <p className="da-empty">{L('Estimation indicative : seule la banque ou la microfinance décide d’un prêt.')}</p>
    </div>
    {a.topClientShare >= 50 && <p className="da-empty">{L('Attention : un seul client fait plus de la moitié de ton chiffre.')}</p>}
    <p className="da-empty">{L('Estimation = moyenne des 3 derniers mois. Ce n’est ni une promesse ni un état financier.')}</p>
    <button type="button" className="c5-btn secondary" onClick={exportCsv}><Download size={16} aria-hidden /> {L('Exporter (CSV)')}</button>
  </section>;
}
