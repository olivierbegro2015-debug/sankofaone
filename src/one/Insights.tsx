import { invoicePilot } from './insights';
import { isQuote } from './salesChain';
import './lotBTerms';
import { useEffect, useMemo, useState } from 'react';
import { recordStatusLabel } from './reviewStatus';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock3 } from 'lucide-react';
import { capTable, issuedInvoice, deadlines, invoiceAmount, legalCalendar, monthGrid, monthlyRevenue, readinessScore, receivables, reminderLinks, reminderText, treasury } from './insights';
import './v5/plainTerms';
import { L, appLocale, wholeNumber } from './appI18n';
import { STATUS_LABELS, type Workspace } from './types';
import type { Receivable } from './insights';
import './insights.css';
import { HIDDEN_AMOUNT, useHideAmounts } from './amountPrivacy';
import { AmountToggle } from './AmountToggle';
import { recentMonths, vatDraft } from './taxDrafts';
import { TaxPortalLinks } from './TaxPortalLinks';
import { withAiName } from './djeliPersona';
import { PARTNER_SERVICES, serviceRequestText } from './partnerServices';
import { COMPANY as SANKOFA_CO } from './legal';
import { DUNNING_LABELS, TENDER_CHECKS, assemblyCheck, bankReadiness, crmPipeline, licenceAlerts, recentTransfers, hrDeadlines, supplierDebts, dunningStage, searchActivities, stockSummary, stockRunoutDays, prospectActions, tenderDeadlines, tenderEligibility, trademarkAlerts, type TenderKey } from './businessTools';

// Cahier du 17 déc., UX-05 : sur un téléphone partagé, les montants du tableau de bord se masquent aussi.
function useMoney() {
  const hidden = useHideAmounts();
  return (n: number) => hidden ? HIDDEN_AMOUNT : wholeNumber(n);
}

const dayMonth = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); return { d: d.getUTCDate(), m: new Intl.DateTimeFormat(appLocale(), { month: 'short', timeZone: 'UTC' }).format(d).replace('.', '').toUpperCase() }; };

function Ring({ value, label }: { value: number; label: string }) {
  return <div className="ins-ring" style={{ ['--v' as string]: value }} role="img" aria-label={`${value} % ${label}`}><div><strong>{value} %</strong><small>{label}</small></div></div>;
}

/** Tableau de bord : indicateur de préparation, échéances et accès Djeli. */
export function DashboardInsights({ workspace, onDeadlines, onDjeli }: { workspace: Workspace; onDeadlines: () => void; onDjeli: () => void }) {
  const { score, parts } = useMemo(() => readinessScore(workspace.records, workspace.documents), [workspace]);
  const dl = useMemo(() => deadlines(workspace.records).filter(d => d.daysLeft <= 60).slice(0, 3), [workspace]);
  return <div className="ins-grid">
    <section className="ins-card">
      <header><div><h2>{L('Ton activité en un coup d’œil')}</h2><p>{L('Indicateur Sankofa, pas officiel')}</p></div></header>
      <div className="ins-score"><Ring value={score} label={L('préparation')} />
        <ul>{parts.map(p => <li key={p.label}>{p.done ? <CheckCircle2 size={20} className="ok" /> : <Circle size={20} className="todo" />}<span><strong>{L(p.label)}</strong><small>{p.points} / {p.max}</small></span></li>)}</ul></div>
    </section>
    <section className="ins-card ins-dark">
      <header><div><h2>{withAiName(L('Djeli, ton assistant IA'), workspace.business.country)}</h2><p>{L('Disponible 24h/24')}</p></div></header>
      <p className="ins-quote">« {L('Quelles sont mes prochaines échéances fiscales ?')} »</p>
      <button className="ins-btn" onClick={onDjeli}>{L('Poser une question')} <ArrowRight size={16} /></button>
    </section>
    <section className="ins-card ins-wide">
      <header><div><h2>{L('Tes prochaines échéances')}</h2></div><button className="ins-link" onClick={onDeadlines}>{L('Voir tout')} <ArrowRight size={14} /></button></header>
      {dl.length ? <ul className="ins-deadlines">{dl.map(d => { const x = dayMonth(d.dueDate); return <li key={d.id}><span className="ins-date"><b>{x.d}</b>{x.m}</span><span><strong>{d.title}</strong><small>{d.overdue ? L('Échéance dépassée') : `${L('Dans')} ${d.daysLeft} ${L('jours')}`}</small></span><em className={d.overdue ? 'late' : ''}>{L(STATUS_LABELS[d.status] ?? d.status)}</em></li>; })}</ul>
        : <p className="ins-empty">{L('Aucune échéance dans les 60 prochains jours.')}</p>}
    </section>
    <LegalCalendarCard workspace={workspace} />
    <BusinessToolsCard workspace={workspace} />
  </div>;
}

/** Fiscalis 360 : calendrier mensuel des obligations. */
export function FiscalCalendar({ workspace }: { workspace: Workspace }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getUTCFullYear(), m: now.getUTCMonth() });
  const all = useMemo(() => deadlines(workspace.records), [workspace]);
  const cells = monthGrid(ym.y, ym.m, all);
  const today = now.toISOString().slice(0, 10);
  const next = all.find(d => !d.overdue);
  const shift = (k: number) => setYm(p => { const d = new Date(Date.UTC(p.y, p.m + k, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const title = new Intl.DateTimeFormat(appLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(ym.y, ym.m, 1)));
  return <section className="ins-fiscal">
    <div className="ins-kpis">
      <div className="ins-kpi dark"><small>{L('Échéances à suivre')}</small><strong>{all.length}</strong></div>
      <div className="ins-kpi"><small>{L('Prochaine échéance (indicative, à vérifier)')}</small><strong>{next ? new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(next.dueDate + 'T00:00:00Z')) : '—'}</strong>{next && <em>{L('Dans')} {next.daysLeft} {L('jours')}</em>}</div>
      <div className="ins-kpi"><small>{L('Échéances dépassées')}</small><strong>{all.filter(d => d.overdue).length}</strong></div>
    </div>
    <div className="ins-card">
      <header><h2 className="ins-cap">{title}</h2><div className="ins-nav"><button aria-label={L('Mois précédent')} onClick={() => shift(-1)}><ChevronLeft size={16} /></button><button onClick={() => setYm({ y: now.getUTCFullYear(), m: now.getUTCMonth() })}>{L('Aujourd’hui')}</button><button aria-label={L('Mois suivant')} onClick={() => shift(1)}><ChevronRight size={16} /></button></div></header>
      <div className="ins-cal">{['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => <b key={d}>{L(d)}</b>)}
        {cells.map(c => <span key={c.date} className={`${c.inMonth ? '' : 'out'} ${c.date === today ? 'today' : ''} ${c.due.length ? 'due' : ''}`} title={c.due.map(d => d.title).join(', ')}>{Number(c.date.slice(8))}{c.due.length > 0 && <i />}</span>)}</div>
    </div>
  </section>;
}

/** My Business : chiffre d’affaires, factures, évolution et factures récentes. */
export function BusinessPilot({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const invoices = workspace.records.filter(r => r.kind === 'invoices' && !isQuote(r.data));
  const months = useMemo(() => monthlyRevenue(workspace.records), [workspace]);
  const { total, pending, issued } = invoicePilot(workspace.records);
  const max = Math.max(1, ...months.map(m => m.total));
  return <section className="ins-pilot">
    <AmountToggle />
    <div className="ins-kpis">
      <div className="ins-kpi dark"><small>{L('Chiffre d’affaires facturé')}</small><strong>{money(total)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Factures émises')}</small><strong>{issued.length}</strong><em>{issued.length} {L('validées')}</em></div>
      <div className="ins-kpi"><small>{L('À valider')}</small><strong>{money(pending.reduce((s, r) => s + invoiceAmount(r), 0))} <sub>FCFA</sub></strong><em>{pending.length} {L('factures')}</em></div>
    </div>
    <div className="ins-card">
      <header><div><h2>{L('Évolution de ton activité')}</h2><p>{L('Montants facturés sur 12 mois')}</p></div></header>
      <div className="ins-bars">{months.map(m => <div key={m.month} title={`${m.month} · ${money(m.total)} FCFA`}><span style={{ height: `${Math.max(3, (m.total / max) * 100)}%` }} /><small>{new Intl.DateTimeFormat(appLocale(), { month: 'narrow', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z'))}</small></div>)}</div>
    </div>
    <ReceivablesCard workspace={workspace} />
    {invoices.length > 0 && <div className="ins-card"><header><h2>{L('Factures récentes')}</h2></header><ul className="ins-invoices">{[...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(r => <li key={r.id}><Clock3 size={16} /><strong>{r.title}</strong><span>{String(r.data['client'] || '')}</span><b>{money(invoiceAmount(r))} FCFA</b><em className={r.status === 'APPROVED' ? 'ok' : ''}>{L(recordStatusLabel(r))}</em></li>)}</ul></div>}
  </section>;
}

/** Calendrier juridique : fins de contrats et vie sociale (rappels indicatifs). */
function LegalCalendarCard({ workspace }: { workspace: Workspace }) {
  const ev = useMemo(() => legalCalendar(workspace.records, new Date(), 365, workspace.business.country).slice(0, 4), [workspace]);
  return <section className="ins-card ins-wide">
    <header><div><h2>{L('Calendrier juridique')}</h2><p>{L('Contrats à renouveler et réunions à prévoir')}</p></div></header>
    {ev.length ? <ul className="ins-deadlines">{ev.map(e => { const x = dayMonth(e.date); return <li key={e.id}><span className="ins-date"><b>{x.d}</b>{x.m}</span><span><strong>{L(e.title)}</strong><small>{e.daysLeft < 0 ? L('Date passée') : `${L('Dans')} ${e.daysLeft} ${L('jours')}`}</small></span><em>{e.source}</em></li>; })}</ul>
      : <p className="ins-empty">{L('Rien à prévoir pour le moment.')}</p>}
  </section>;
}

/** Créances : factures non soldées et retards de paiement. */
function ReceivablesCard({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const r = useMemo(() => receivables(workspace.records), [workspace]);
  if (!r.items.length) return null;
  return <div className="ins-card">
    <header><div><h2>{L('À encaisser')}</h2><p>{money(r.total)} FCFA · {L('dont en retard')} {money(r.overdueTotal)} FCFA</p></div></header>
    <ul className="ins-invoices">{r.items.slice(0, 5).map(i => <li key={i.id}><Clock3 size={16} /><strong>{i.title}</strong><span>{i.client}</span><b>{money(i.amount)} FCFA</b><em className={i.overdue ? 'late' : ''}>{i.overdue ? `${L('Retard')} · ${i.ageDays} ${L('jours')}` : `${i.ageDays} ${L('jours')}`}</em>{i.overdue && <Remind item={i} business={workspace.business.name} />}</li>)}</ul>
  </div>;
}

/** Relance d'une facture en retard : WhatsApp ou e-mail ouvert avec un message prêt ; c'est le client qui l'envoie. */
function Remind({ item, business }: { item: Receivable; business: string }) {
  const text = reminderText(L(REMINDER), { client: item.client, title: item.title, amount: `${wholeNumber(item.amount)} FCFA`, business });
  const links = reminderLinks(item, text, `${L('Rappel de facture')} · ${item.title}`);
  return <div className="ins-remind"><a href={links.whatsapp} target="_blank" rel="noopener noreferrer">{L('Relancer sur WhatsApp')}</a>{links.email && <a href={links.email}>{L('Par e-mail')}</a>}</div>;
}
const REMINDER = 'Bonjour {client}, petit rappel : la facture « {title} » de {amount} n’est pas encore payée. Merci de la régler dès que possible. {business}';

/** Trésorerie : solde des comptes de classe 5, encaissements attendus et prévision. */
export function TreasuryCard({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const t = useMemo(() => treasury(workspace.journal ?? [], workspace.records), [workspace]);
  const max = Math.max(1, ...t.months.map(m => Math.abs(m.net)));
  return <section className="ins-pilot">
    <AmountToggle />
    <div className="ins-kpis">
      <div className="ins-kpi dark"><small>{L('Trésorerie disponible')}</small><strong>{money(t.balance)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Encaissements attendus')}</small><strong>{money(t.incoming)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Prévision')}</small><strong>{money(t.forecast)} <sub>FCFA</sub></strong>{t.low && <em className="late">{L('Trésorerie basse')}</em>}</div>
    </div>
    <p className="ins-asof" data-testid="treasury-asof">{t.asOf ? `${L('Dernier solde connu')} : ${new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(t.asOf + 'T00:00:00Z'))} (${L('dernière écriture validée')}).` : L('Aucune écriture validée : le solde n’est pas encore connu.')}</p>
    <div className="ins-card"><header><div><h2>{L('Mouvements de trésorerie')}</h2><p>{L('Banque, Mobile Money et caisse, sur 6 mois')}</p></div></header>
      <div className="ins-bars">{t.months.map(m => <div key={m.month} title={`${m.month} · ${money(m.net)} FCFA`}><span style={{ height: `${Math.max(3, (Math.abs(m.net) / max) * 100)}%`, opacity: m.net < 0 ? 0.45 : 1 }} /><small>{new Intl.DateTimeFormat(appLocale(), { month: 'narrow', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z'))}</small></div>)}</div>
    </div>
  </section>;
}

/** Brouillon de TVA mensuelle à partir des factures validées et des écritures de TVA récupérable. */
export function VatDraftCard({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const months = useMemo(() => recentMonths(), []);
  const [month, setMonth] = useState(months[0]!);
  const d = useMemo(() => vatDraft(workspace.records, workspace.journal ?? [], workspace.business.country, month), [workspace, month]);
  const label = (m: string) => new Intl.DateTimeFormat(appLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  return <div className="ins-card"><header><div><h2>{L('Brouillon de déclaration de TVA')}</h2><p>{L('Fait avec tes factures et tes dépenses. Vérifie avant de déclarer.')}</p></div>
    <select value={month} onChange={e => setMonth(e.target.value)} aria-label={L('Mois à déclarer')}>{months.map(m => <option key={m} value={m}>{label(m)}</option>)}</select></header>
    <ul className="ins-invoices">
      <li><Circle size={16} /><strong>{L('Chiffre d’affaires hors taxe')}</strong><span>{d.invoices} {L('facture(s) validée(s)')}</span><b>{money(d.base)} FCFA</b></li>
      {d.rate !== null ? <>
        <li><Circle size={16} /><strong>{L('TVA collectée')}</strong><span>{Math.round(d.rate * 100)} %</span><b>{money(d.collected!)} FCFA</b></li>
        <li><Circle size={16} /><strong>{L('TVA récupérable')}</strong><span>{L('comptes 445')}</span><b>− {money(d.deductible)} FCFA</b></li>
        <li><CheckCircle2 size={16} /><strong>{d.net! >= 0 ? L('TVA à payer (estimation)') : L('Crédit de TVA (estimation)')}</strong><span /><b>{money(Math.abs(d.net!))} FCFA</b></li>
      </> : <li><Circle size={16} /><strong>{L('Aucun taux de TVA validé pour ce pays')}</strong><span>{L('Seul le chiffre d’affaires est préparé.')}</span><b /></li>}
    </ul>
    <p className="ins-note">{L('Ce n’est qu’un brouillon. Vérifie d’abord quel impôt tu paies. Seule la déclaration sur le site officiel compte.')}</p>
    <TaxPortalLinks country={workspace.business.country} />
    <p><a className="c5-btn secondary" href="/outils-gestion">{L('Outils de gestion : rapprochement, financements, paie')}</a></p>
  </div>;
}

/** Outils du registre visibles à côté de la répartition du capital : délai de rupture du stock et prochaine action des prospects inscrits au registre. */
export function RegistryTools({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const reg = useMemo(() => workspace.records.filter(r => r.kind === 'registry'), [workspace]);
  const stock = useMemo(() => stockSummary(reg), [reg]);
  const prospects = useMemo(() => prospectActions(reg, new Date().toISOString().slice(0, 10)), [reg]);
  if (!stock.items.length && !prospects.length) return null;
  return <div className="ins-card">
    {stock.items.length > 0 && <><AmountToggle /><header><div><h2>{L('Mon stock')}</h2><p>{L('Valeur du stock')} : {money(stock.totalValue)} FCFA</p></div></header><StockRunout items={stock.items} /></>}
    {prospects.length > 0 && <><h3>{L('Prochaine action par prospect')}</h3><ProspectList items={prospects} /></>}
  </div>;
}

function ProspectList({ items }: { items: ReturnType<typeof prospectActions> }) {
  return <ul className="ins-prospects" aria-label={L('Prochaine action par prospect')}>{items.map(x => <li key={x.id}><strong>{x.name}</strong> — {L(x.action)}{x.date && x.days !== null ? ` · ${new Date(x.date + 'T00:00:00Z').toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} · ${x.days < 0 ? `${L('en retard de')} ${-x.days} ${L(-x.days > 1 ? 'jours' : 'jour')}` : x.days === 0 ? L('aujourd’hui') : `${L('dans')} ${x.days} ${L(x.days > 1 ? 'jours' : 'jour')}`}` : ''}</li>)}</ul>;
}

/** STO-05 : la personne écrit ses sorties par jour (estimation corrigeable, gardée sur l'appareil) ; le délai reste indicatif. */
function StockRunout({ items }: { items: { id: string; name: string; qty: number }[] }) {
  const [out, setOut] = useState<Record<string, string>>({});
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('sankofa.stockOut') ?? '{}') as unknown; if (v && typeof v === 'object') setOut(v as Record<string, string>); } catch { /* storage unavailable */ } }, []);
  const change = (id: string, value: string) => setOut(cur => { const next = { ...cur, [id]: value }; try { localStorage.setItem('sankofa.stockOut', JSON.stringify(next)); } catch { /* storage unavailable */ } return next; });
  return <details className="ins-runout"><summary>{L('Dans combien de jours je serai en rupture ?')}</summary>
    <p><small>{L('Écris combien tu en sors par jour, à peu près. C’est ton estimation : tu peux la corriger. Le délai est indicatif.')}</small></p>
    <ul>{items.map(i => { const days = stockRunoutDays(i.qty, Number(out[i.id])); return <li key={i.id}><label><span>{i.name} · {wholeNumber(i.qty)} {L('en stock')}</span><input className="one-input" type="number" inputMode="decimal" min={0} step="any" value={out[i.id] ?? ''} onChange={e => change(i.id, e.target.value)} aria-label={`${L('Sorties par jour')} · ${i.name}`} placeholder={L('Sorties par jour')} /></label><strong>{days === null ? L('Écris tes sorties par jour') : days === 0 ? L('Rupture aujourd’hui') : `${L('Environ')} ${wholeNumber(days)} ${L(days > 1 ? 'jours' : 'jour')}`}</strong></li>; })}</ul>
  </details>;
}

/** Registre légal : répartition du capital entre associés. */
export function CapTable({ workspace }: { workspace: Workspace }) {
  const c = useMemo(() => capTable(workspace.records), [workspace]);
  if (!c.rows.length) return null;
  return <div className="ins-card"><header><div><h2>{L('Répartition du capital')}</h2><p>{wholeNumber(c.total)} {L('parts')}</p></div></header>
    <ul className="ins-invoices">{c.rows.map(r => <li key={r.id}><Circle size={16} /><strong>{r.name}</strong><span>{r.role}</span><b>{wholeNumber(r.shares)} {L('parts')}</b><em className="ok">{r.pct} %</em></li>)}</ul>
    <details className="ins-terms"><summary>{L('Que veulent dire ces mots ?')}</summary><dl>
      <dt>{L('Capital')}</dt><dd>{L('L’argent ou les biens que les associés ont apportés à l’entreprise.')}</dd>
      <dt>{L('Part')}</dt><dd>{L('Un morceau du capital. Plus tu as de parts, plus ta voix compte.')}</dd>
      <dt>{L('Associé')}</dt><dd>{L('Une personne qui possède des parts de l’entreprise.')}</dd>
      <dt>%</dt><dd>{L('Ce que les parts d’un associé représentent sur le total.')}</dd>
    </dl><p><small>{L('Ici tu consultes seulement. Pour changer une inscription, ouvre le registre.')}</small></p></details>
  </div>;
}

/** Lot 60-2 : stocks, recouvrement amiable, marques, appels d’offres et nomenclature. */
function BusinessToolsCard({ workspace }: { workspace: Workspace }) {
  const money = useMoney();
  const reg = useMemo(() => workspace.records.filter(r => r.kind === 'registry'), [workspace]);
  const stock = useMemo(() => stockSummary(reg), [reg]);
  const marks = useMemo(() => trademarkAlerts(reg), [reg]);
  const tenders = useMemo(() => tenderDeadlines(reg), [reg]);
  const late = useMemo(() => receivables(workspace.records).items.filter(i => i.overdue), [workspace]);
  const registered = workspace.records.some(r => r.kind === 'formalizations' && r.status === 'OFFICIAL_PROOF_RECORDED');
  const [checks, setChecks] = useState<Partial<Record<TenderKey, boolean>>>({});
  const tender = tenderEligibility({ ...checks, registered: registered || checks.registered === true });
  const [q, setQ] = useState('');
  const crm = useMemo(() => crmPipeline(reg), [reg]);
  const prospects = useMemo(() => prospectActions(reg, new Date().toISOString().slice(0, 10)), [reg]);
  const debts = useMemo(() => supplierDebts(reg), [reg]);
  const hr = useMemo(() => hrDeadlines(reg), [reg]);
  const lic = useMemo(() => licenceAlerts(reg), [reg]);
  const moves = useMemo(() => recentTransfers(reg).slice(0, 5), [reg]);
  const [ag, setAg] = useState<{ form: 'SA' | 'SARL'; kind: 'AGO' | 'AGE'; second: boolean; presentPct: number; forPct: number }>({ form: 'SARL', kind: 'AGO', second: false, presentPct: 100, forPct: 60 });
  const agr = assemblyCheck(ag);
  const rec = useMemo(() => receivables(workspace.records), [workspace]);
  const bank = bankReadiness({ registered, invoices: workspace.records.filter(issuedInvoice).length, paidInvoices: workspace.records.filter(r => issuedInvoice(r) && (r.status === 'PAID' || r.data['paid'] === true || r.carnetDue === 0)).length, maxDaysLate: Math.max(0, ...rec.items.map(i => i.daysLate)), contracts: workspace.records.filter(r => r.kind === 'contracts').length, associates: reg.filter(r => r.data['entryType'] === 'ASSOCIATE').length });
  return <section className="ins-card ins-wide">
    <header><div><h2>{L('Outils de gestion')}</h2><p>{L('Indicatif, à vérifier avec ton conseil')}</p></div></header>
    <h3>{L('Stocks')}</h3>
    {stock.items.length ? <p>{L('Valeur du stock')} : <strong>{money(stock.totalValue)} FCFA</strong>{stock.low.length ? ` · ${L('Sous le seuil')} : ${stock.low.map(i => i.name).join(', ')}` : ''}</p> : <p className="ins-empty">{L('Ajoute tes articles dans le registre (« Article en stock »).')}</p>}
    {stock.items.length > 0 && <StockRunout items={stock.items} />}
    <h3>{L('Factures impayées')}</h3>
    {late.length ? <ul>{late.slice(0, 5).map(i => <li key={i.id}><strong>{i.title}</strong> — {money(i.amount)} FCFA · {L(DUNNING_LABELS[dunningStage(i.daysLate)])}</li>)}</ul> : <p className="ins-empty">{L('Aucune facture en retard.')}</p>}
    <h3>{L('Marques à renouveler')}</h3>
    {marks.length ? <ul>{marks.map(m => <li key={m.id}><strong>{m.name}</strong> — {m.dueDate} · {m.state === 'GRACE' ? L('Délai de grâce, renouvelle vite') : `${L('Dans')} ${m.daysLeft} ${L('jours')}`}</li>)}</ul> : <p className="ins-empty">{L('Aucune marque à renouveler dans les 6 mois.')}</p>}
    <h3>{L('Puis-je répondre à un appel d’offres ?')} — {tender.score} %</h3>
    {tenders.length ? <ul>{tenders.map(x => <li key={x.id}><strong>{x.name}</strong>{x.buyer ? ` (${x.buyer})` : ''} — {x.deadline} · {x.daysLeft < 0 ? L('Date limite passée') : `${L('Dans')} ${x.daysLeft} ${L('jours')}`}</li>)}</ul> : <p className="ins-empty">{L('Ajoute tes appels d’offres dans le registre pour suivre leurs dates limites.')}</p>}
    <ul>{TENDER_CHECKS.map(c => <li key={c.key}><label><input type="checkbox" checked={c.key === 'registered' && registered ? true : checks[c.key] === true} disabled={c.key === 'registered' && registered} onChange={e => setChecks(v => ({ ...v, [c.key]: e.target.checked }))} /> {L(c.label)}</label></li>)}</ul>
    <h3>{L('Prospects et clients')}</h3>
    {crm.open || crm.won ? <p>{crm.open} {L('en cours')} · {money(crm.expected)} FCFA {L('espérés')} · {crm.won} {L('gagnés')}{crm.due.length ? ` · ${L('À relancer')} : ${crm.due.map(d => d.name).join(', ')}` : ''}</p> : <p className="ins-empty">{L('Ajoute tes prospects dans le registre (« Prospect / client »).')}</p>}
    {prospects.length > 0 && <ProspectList items={prospects} />}
    <h3>{L('Fournisseurs à payer')}</h3>
    {debts.total ? <p>{L('Total dû')} : <strong>{money(debts.total)} FCFA</strong>{debts.due.length ? ` · ${L('Bientôt dû')} : ${debts.due.map(d => `${d.name} (${d.daysLeft < 0 ? L('en retard') : d.daysLeft + ' ' + L('jours')})`).join(', ')}` : ''}</p> : <p className="ins-empty">{L('Aucun achat fournisseur à payer.')}</p>}
    <h3>{L('Salariés : dates à venir')}</h3>
    {hr.length ? <ul>{hr.map(h => <li key={h.id}><strong>{h.name}</strong> — {L(h.kind === 'TRIAL' ? 'Fin de la période d’essai' : 'Fin du contrat')} {h.date} · {L('Dans')} {h.daysLeft} {L('jours')}</li>)}</ul> : <p className="ins-empty">{L('Aucune fin d’essai ou de contrat dans les 30 jours.')}</p>}
    <h3>{L('Licences et agréments')}</h3>
    {lic.length ? <ul>{lic.map(x => <li key={x.id}><strong>{x.name}</strong> ({x.authority}) — {x.date} · {x.daysLeft < 0 ? L('Expiré') : `${L('Dans')} ${x.daysLeft} ${L('jours')}`}</li>)}</ul> : <p className="ins-empty">{L('Aucune licence n’expire dans les 3 mois.')}</p>}
    <h3>{L('Cessions de parts')}</h3>
    {moves.length ? <ul>{moves.map(m => <li key={m.id}>{m.date} — {m.from} → {m.to} : {money(m.shares)} {L('titres')}</li>)}</ul> : <p className="ins-empty">{L('Aucune cession inscrite.')}</p>}
    <h3>{L('Mon assemblée est-elle valable ?')}</h3>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <select className="one-input" aria-label={L('Forme')} value={ag.form} onChange={e => setAg(v => ({ ...v, form: e.target.value === 'SA' ? 'SA' : 'SARL' }))}><option value="SARL">SARL</option><option value="SA">SA</option></select>
      <select className="one-input" aria-label={L('Assemblée')} value={ag.kind} onChange={e => setAg(v => ({ ...v, kind: e.target.value === 'AGE' ? 'AGE' : 'AGO' }))}><option value="AGO">{L('Ordinaire')}</option><option value="AGE">{L('Extraordinaire')}</option></select>
      <label><input type="checkbox" checked={ag.second} onChange={e => setAg(v => ({ ...v, second: e.target.checked }))} /> {L('2e convocation')}</label>
      <label>{L('Présents (% du capital)')} <input className="one-input" type="number" min={0} max={100} value={ag.presentPct} onChange={e => setAg(v => ({ ...v, presentPct: Number(e.target.value) }))} /></label>
      <label>{L('Votes pour (% du capital)')} <input className="one-input" type="number" min={0} max={100} value={ag.forPct} onChange={e => setAg(v => ({ ...v, forPct: Number(e.target.value) }))} /></label>
    </div>
    <p><strong>{agr.adopted ? L('Résolution adoptée') : L('Résolution non adoptée')}</strong> · {L('Quorum')} {agr.quorumOk ? '✓' : '✗'} · {L('Majorité')} {agr.majorityOk ? '✓' : '✗'} — {L('Règles OHADA par défaut ; tes statuts peuvent exiger plus.')}</p>
    <h3>{L('Prêt pour un financement ?')} — {bank.score} / 100</h3>
    <p className="ins-empty">{L('Indicateur interne, pas un score de crédit ni une garantie de prêt.')}</p>
    {bank.todo.length ? <ul>{bank.todo.map(t => <li key={t}>{L(t)}</li>)}</ul> : null}
    <h3>{L('Services avec nos partenaires')}</h3>
    <ul>{PARTNER_SERVICES.map(x => <li key={x.code}><strong>{L(x.title)}</strong> — {L(x.partner)} · {L('À fournir')} : {x.pieces.map(L).join(', ')} · <a href={`${SANKOFA_CO.whatsapp}?text=${encodeURIComponent(serviceRequestText(x, workspace.business?.name))}`} target="_blank" rel="noopener noreferrer">{L('Je le demande')}</a></li>)}</ul>
    <h3>{L('Trouver mon secteur d’activité')}</h3>
    <input className="one-input" value={q} onChange={e => setQ(e.target.value)} placeholder={L('Ex. restauration, transport…')} aria-label={L('Trouver mon secteur d’activité')} />
    <ul>{searchActivities(q).slice(0, 5).map(([c, l]) => <li key={c}><strong>{c}</strong> — {L(l)}</li>)}</ul>
  </section>;
}
