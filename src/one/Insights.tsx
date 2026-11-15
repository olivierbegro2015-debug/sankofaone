import { useMemo, useState } from 'react';
import { recordStatusLabel } from './reviewStatus';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock3 } from 'lucide-react';
import { capTable, deadlines, invoiceAmount, legalCalendar, monthGrid, monthlyRevenue, readinessScore, receivables, reminderLinks, reminderText, treasury } from './insights';
import './v5/plainTerms';
import { L, appLocale } from './appI18n';
import { STATUS_LABELS, type Workspace } from './types';
import type { Receivable } from './insights';
import './insights.css';
import { recentMonths, vatDraft } from './taxDrafts';
import { TaxPortalLinks } from './TaxPortalLinks';
import { withAiName } from './djeliPersona';

const fmt = (n: number) => new Intl.NumberFormat(appLocale(), { maximumFractionDigits: 0 }).format(n);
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
      <header><div><h2>{L('Ton activité en un coup d’œil')}</h2><p>{L('Indicateur de préparation interne, non officiel')}</p></div></header>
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
  const invoices = workspace.records.filter(r => r.kind === 'invoices');
  const months = useMemo(() => monthlyRevenue(workspace.records), [workspace]);
  const total = invoices.reduce((s, r) => s + invoiceAmount(r), 0);
  const pending = invoices.filter(r => r.status !== 'APPROVED');
  const max = Math.max(1, ...months.map(m => m.total));
  return <section className="ins-pilot">
    <div className="ins-kpis">
      <div className="ins-kpi dark"><small>{L('Chiffre d’affaires facturé')}</small><strong>{fmt(total)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Factures émises')}</small><strong>{invoices.length}</strong><em>{invoices.length - pending.length} {L('validées')}</em></div>
      <div className="ins-kpi"><small>{L('À valider')}</small><strong>{fmt(pending.reduce((s, r) => s + invoiceAmount(r), 0))} <sub>FCFA</sub></strong><em>{pending.length} {L('factures')}</em></div>
    </div>
    <div className="ins-card">
      <header><div><h2>{L('Évolution de ton activité')}</h2><p>{L('Montants facturés sur 12 mois')}</p></div></header>
      <div className="ins-bars">{months.map(m => <div key={m.month} title={`${m.month} · ${fmt(m.total)} FCFA`}><span style={{ height: `${Math.max(3, (m.total / max) * 100)}%` }} /><small>{new Intl.DateTimeFormat(appLocale(), { month: 'narrow', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z'))}</small></div>)}</div>
    </div>
    <ReceivablesCard workspace={workspace} />
    {invoices.length > 0 && <div className="ins-card"><header><h2>{L('Factures récentes')}</h2></header><ul className="ins-invoices">{[...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(r => <li key={r.id}><Clock3 size={16} /><strong>{r.title}</strong><span>{String(r.data['client'] || '')}</span><b>{fmt(invoiceAmount(r))} FCFA</b><em className={r.status === 'APPROVED' ? 'ok' : ''}>{L(recordStatusLabel(r))}</em></li>)}</ul></div>}
  </section>;
}

/** Calendrier juridique : fins de contrats et vie sociale (rappels indicatifs). */
function LegalCalendarCard({ workspace }: { workspace: Workspace }) {
  const ev = useMemo(() => legalCalendar(workspace.records).slice(0, 4), [workspace]);
  return <section className="ins-card ins-wide">
    <header><div><h2>{L('Calendrier juridique')}</h2><p>{L('Contrats à renouveler et vie de la société — rappels indicatifs')}</p></div></header>
    {ev.length ? <ul className="ins-deadlines">{ev.map(e => { const x = dayMonth(e.date); return <li key={e.id}><span className="ins-date"><b>{x.d}</b>{x.m}</span><span><strong>{L(e.title)}</strong><small>{e.daysLeft < 0 ? L('Date passée') : `${L('Dans')} ${e.daysLeft} ${L('jours')}`}</small></span><em>{e.source}</em></li>; })}</ul>
      : <p className="ins-empty">{L('Aucun renouvellement ni assemblée à prévoir pour le moment.')}</p>}
  </section>;
}

/** Créances : factures non soldées et retards de paiement. */
function ReceivablesCard({ workspace }: { workspace: Workspace }) {
  const r = useMemo(() => receivables(workspace.records), [workspace]);
  if (!r.items.length) return null;
  return <div className="ins-card">
    <header><div><h2>{L('À encaisser')}</h2><p>{fmt(r.total)} FCFA · {L('dont en retard')} {fmt(r.overdueTotal)} FCFA</p></div></header>
    <ul className="ins-invoices">{r.items.slice(0, 5).map(i => <li key={i.id}><Clock3 size={16} /><strong>{i.title}</strong><span>{i.client}</span><b>{fmt(i.amount)} FCFA</b><em className={i.overdue ? 'late' : ''}>{i.overdue ? `${L('Retard')} · ${i.ageDays} ${L('jours')}` : `${i.ageDays} ${L('jours')}`}</em>{i.overdue && <Remind item={i} business={workspace.business.name} />}</li>)}</ul>
  </div>;
}

/** Relance d'une facture en retard : WhatsApp ou e-mail ouvert avec un message prêt ; c'est le client qui l'envoie. */
function Remind({ item, business }: { item: Receivable; business: string }) {
  const text = reminderText(L(REMINDER), { client: item.client, title: item.title, amount: `${fmt(item.amount)} FCFA`, business });
  const links = reminderLinks(item, text, `${L('Rappel de facture')} · ${item.title}`);
  return <span className="ins-remind"><a href={links.whatsapp} target="_blank" rel="noopener noreferrer">{L('Relancer sur WhatsApp')}</a>{links.email && <a href={links.email}>{L('Par e-mail')}</a>}</span>;
}
const REMINDER = 'Bonjour {client}, petit rappel : la facture « {title} » de {amount} n’est pas encore payée. Merci de la régler dès que possible. {business}';

/** Trésorerie : solde des comptes de classe 5, encaissements attendus et prévision. */
export function TreasuryCard({ workspace }: { workspace: Workspace }) {
  const t = useMemo(() => treasury(workspace.journal ?? [], workspace.records), [workspace]);
  const max = Math.max(1, ...t.months.map(m => Math.abs(m.net)));
  return <section className="ins-pilot">
    <div className="ins-kpis">
      <div className="ins-kpi dark"><small>{L('Trésorerie disponible')}</small><strong>{fmt(t.balance)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Encaissements attendus')}</small><strong>{fmt(t.incoming)} <sub>FCFA</sub></strong></div>
      <div className="ins-kpi"><small>{L('Prévision')}</small><strong>{fmt(t.forecast)} <sub>FCFA</sub></strong>{t.low && <em className="late">{L('Trésorerie basse')}</em>}</div>
    </div>
    <div className="ins-card"><header><div><h2>{L('Mouvements de trésorerie')}</h2><p>{L('Banques, Mobile Money et caisse (comptes 5) sur 6 mois')}</p></div></header>
      <div className="ins-bars">{t.months.map(m => <div key={m.month} title={`${m.month} · ${fmt(m.net)} FCFA`}><span style={{ height: `${Math.max(3, (Math.abs(m.net) / max) * 100)}%`, opacity: m.net < 0 ? 0.45 : 1 }} /><small>{new Intl.DateTimeFormat(appLocale(), { month: 'narrow', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z'))}</small></div>)}</div>
    </div>
  </section>;
}

/** Brouillon de TVA mensuelle à partir des factures validées et des écritures de TVA récupérable. */
export function VatDraftCard({ workspace }: { workspace: Workspace }) {
  const months = useMemo(() => recentMonths(), []);
  const [month, setMonth] = useState(months[0]!);
  const d = useMemo(() => vatDraft(workspace.records, workspace.journal ?? [], workspace.business.country, month), [workspace, month]);
  const label = (m: string) => new Intl.DateTimeFormat(appLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  return <div className="ins-card"><header><div><h2>{L('Brouillon de déclaration de TVA')}</h2><p>{L('Préparé à partir de tes factures validées et de tes écritures. À vérifier avant de déclarer.')}</p></div>
    <select value={month} onChange={e => setMonth(e.target.value)} aria-label={L('Mois à déclarer')}>{months.map(m => <option key={m} value={m}>{label(m)}</option>)}</select></header>
    <ul className="ins-invoices">
      <li><Circle size={16} /><strong>{L('Chiffre d’affaires hors taxe')}</strong><span>{d.invoices} {L('facture(s) validée(s)')}</span><b>{fmt(d.base)} FCFA</b></li>
      {d.rate !== null ? <>
        <li><Circle size={16} /><strong>{L('TVA collectée')}</strong><span>{Math.round(d.rate * 100)} %</span><b>{fmt(d.collected!)} FCFA</b></li>
        <li><Circle size={16} /><strong>{L('TVA récupérable')}</strong><span>{L('comptes 445')}</span><b>− {fmt(d.deductible)} FCFA</b></li>
        <li><CheckCircle2 size={16} /><strong>{d.net! >= 0 ? L('TVA à payer (estimation)') : L('Crédit de TVA (estimation)')}</strong><span /><b>{fmt(Math.abs(d.net!))} FCFA</b></li>
      </> : <li><Circle size={16} /><strong>{L('Aucun taux de TVA validé pour ce pays')}</strong><span>{L('Seul le chiffre d’affaires est préparé.')}</span><b /></li>}
    </ul>
    <p className="ins-note">{L('Brouillon interne : vérifie d’abord ton régime fiscal (TVA, impôt synthétique ou autre). Seule la déclaration faite sur le portail officiel compte.')}</p>
    {workspace.business.country === 'CI' && <TaxPortalLinks />}
  </div>;
}

/** Registre légal : répartition du capital entre associés. */
export function CapTable({ workspace }: { workspace: Workspace }) {
  const c = useMemo(() => capTable(workspace.records), [workspace]);
  if (!c.rows.length) return null;
  return <div className="ins-card"><header><div><h2>{L('Répartition du capital')}</h2><p>{fmt(c.total)} {L('parts')}</p></div></header>
    <ul className="ins-invoices">{c.rows.map(r => <li key={r.id}><Circle size={16} /><strong>{r.name}</strong><span>{r.role}</span><b>{fmt(r.shares)} {L('parts')}</b><em className="ok">{r.pct} %</em></li>)}</ul>
  </div>;
}
