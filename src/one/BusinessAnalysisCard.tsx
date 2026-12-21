import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { L } from './appI18n';
import type { Workspace } from './types';
import { businessAnalysis, monthlyReport, productMargins, repaymentCapacity, stressTest, maturityDiagnostic, workingCapital, economicResults, toCsv } from './dataAnalytics';
import { deadlines, receivables } from './insights';
import { stockSummary } from './businessTools';
import { companyFormed } from './payments';
import { postedEntry, issuedInvoice } from './insights';
import { SeriesCard, ShareCard, daNumber } from './DataAnalysisCharts';
import { saveCsv } from './desk/types';
import './dataAnalysis.css';
import './lotBTerms';

/** Entrepreneur data analysis: income, expenses, margin, trend, next-month estimate and client concentration. */
export function BusinessAnalysisCard({ workspace }: { workspace: Workspace }) {
  const a = useMemo(() => businessAnalysis(workspace.journal ?? [], workspace.records), [workspace]);
  const products = useMemo(() => productMargins(workspace.records), [workspace]);
  const report = useMemo(() => monthlyReport({ months: a.months, receivables: receivables(workspace.records), deadlines: deadlines(workspace.records), lowStock: stockSummary(workspace.records.filter(r => r.kind === 'registry')).low.map(i => i.name) }), [a, workspace]);
  const extra = useMemo(() => {
    const stock = stockSummary(workspace.records.filter(r => r.kind === 'registry'));
    const journal = workspace.journal ?? [];
    return {
      maturity: maturityDiagnostic({ formed: companyFormed(workspace.records), invoices: workspace.records.filter(issuedInvoice).length, postedEntries: journal.filter(postedEntry).length, months: a.months, documents: workspace.documents.length, stockItems: stock.items.length }),
      bfr: workingCapital({ receivables: receivables(workspace.records).total, stockValue: stock.totalValue, journal, months: a.months }),
      results: economicResults(a.months, workspace.records),
    };
  }, [a, workspace]);
  const [loan, setLoan] = useState({ amount: '', rate: '', term: '12' });
  const cap = repaymentCapacity(a.months, loan.amount ? { amount: Number(loan.amount), annualRatePct: Number(loan.rate) || 0, termMonths: Number(loan.term) || 0 } : undefined);
  const six = a.months.slice(-6);
  const avg = (k: 'income' | 'expenses') => six.length ? Math.round(six.reduce((t, m) => t + m[k], 0) / six.length) : 0;
  const stress = cap.instalment !== null ? stressTest(avg('income'), avg('expenses'), cap.instalment) : null;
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
    <div className="da-report" data-testid="maturity">
      <h3>{L('Où en est mon entreprise ?')}</h3>
      <p><b>{L('Niveau')} {extra.maturity.level}/5 · {L(extra.maturity.label)}</b></p>
      {extra.maturity.next.length > 0 && <><p>{L('Pour passer au niveau suivant :')}</p><ul>{extra.maturity.next.map(n => <li key={n}>{L(n)}</li>)}</ul></>}
      <p className="da-empty">{L('Indicateur interne calculé sur mes données : ce n’est ni une note ni une certification.')}</p>
    </div>
    <div className="da-report" data-testid="working-capital">
      <h3>{L('Argent bloqué dans mon activité')}</h3>
      <div className="da-kpis">
        <div><b>{daNumber(extra.bfr.receivables)} FCFA</b><small>{L('Factures pas encore payées')}</small></div>
        <div><b>{daNumber(extra.bfr.stockValue)} FCFA</b><small>{L('Valeur du stock')}</small></div>
        <div><b>{daNumber(extra.bfr.supplierDebt)} FCFA</b><small>{L('Dettes fournisseurs')}</small></div>
        <div><b>{daNumber(extra.bfr.need)} FCFA</b><small>{L('Besoin en fonds de roulement')}{extra.bfr.days !== null ? ` · ${extra.bfr.days} ${L('jours de ventes')}` : ''}</small></div>
      </div>
    </div>
    <div className="da-report" data-testid="economic-results">
      <h3>{L('Mes progrès depuis le début')}</h3>
      {extra.results.enough
        ? <div className="da-kpis">
            <div><b>{daNumber(extra.results.firstIncome)} → {daNumber(extra.results.lastIncome)} FCFA</b><small>{L('Recettes moyennes par mois')}{extra.results.incomeChange !== null ? ` · ${pct(extra.results.incomeChange)}` : ''}</small></div>
            <div><b>{extra.results.marginGain >= 0 ? '+' : ''}{daNumber(extra.results.marginGain)} FCFA</b><small>{L('Évolution de la marge par mois')}</small></div>
            <div><b>{extra.results.clients}</b><small>{L('Clients facturés')}</small></div>
          </div>
        : <p className="da-empty">{L('Il faut au moins 4 mois d’activité enregistrés pour mesurer tes progrès.')}</p>}
    </div>
    <div className="da-report" data-testid="repayment-capacity">
      <h3>{L('Combien puis-je rembourser chaque mois ?')}</h3>
      <p><b>{daNumber(cap.maxInstalment)} FCFA</b> {L('par mois au maximum (un tiers de ma marge moyenne des 6 derniers mois).')}</p>
      <div className="da-loan">
        <label className="c5-field">{L('Montant du prêt (FCFA)')}<input inputMode="numeric" value={loan.amount} onChange={e => setLoan({ ...loan, amount: e.target.value.replace(/\D/g, '') })} /></label>
        <label className="c5-field">{L('Taux annuel (%)')}<input inputMode="decimal" value={loan.rate} onChange={e => setLoan({ ...loan, rate: e.target.value.replace(/[^\d.]/g, '') })} /></label>
        <label className="c5-field">{L('Durée (mois)')}<input inputMode="numeric" value={loan.term} onChange={e => setLoan({ ...loan, term: e.target.value.replace(/\D/g, '') })} /></label>
      </div>
      {cap.instalment !== null && <p>{L('Mensualité')} : <b>{daNumber(cap.instalment)} FCFA</b> · {L(cap.affordable ? 'Supportable avec ma marge actuelle.' : 'Trop lourde pour ma marge actuelle.')}</p>}
      {stress && <div data-testid="loan-stress">
        <p>{L('Chaque mois, après mes dépenses et la mensualité')} : <b>{stress.left < 0 ? `${L('il me manque')} ${daNumber(-stress.left)}` : `${L('il me reste')} ${daNumber(stress.left)}`} FCFA</b></p>
        <p>{L('Si mes recettes baissent de')} {stress.dropPct} % : <b>{stress.shortfall > 0 ? `${L('il me manque')} ${daNumber(stress.shortfall)}` : `${L('il me reste')} ${daNumber(stress.stressed)}`} FCFA</b></p>
        <p className="da-empty">{L('Calcul fait sur la moyenne de mes 6 derniers mois. La baisse est une hypothèse, pas une prévision.')}</p>
      </div>}
      <p className="da-empty">{L('Estimation indicative : seule la banque ou la microfinance décide d’un prêt.')}</p>
    </div>
    {a.topClientShare >= 50 && <p className="da-empty">{L('Attention : un seul client fait plus de la moitié de ton chiffre.')}</p>}
    <p className="da-empty">{L('Estimation = moyenne des 3 derniers mois. Ce n’est ni une promesse ni un état financier.')}</p>
    <button type="button" className="c5-btn secondary" onClick={exportCsv}><Download size={16} aria-hidden /> {L('Exporter (CSV)')}</button>
  </section>;
}
