import { useEffect, useState } from 'react';
import { request } from './api';
import { countryName } from './countries';
import { formalizationStageLabels } from './compliance';
import { STATUS_LABELS } from './types';
import { fcfa } from './money';
import { FINANCE_RECIPIENT_LABEL, type FinanceRecipientKind } from './businessPassport';
import { FINANCING_REQUESTS_NOTICE } from './financingRequests';

type Tally = { key: string; count: number }[];
type Dash = {
  clients: { total: number; last30: number }; businesses: number;
  revenue: { total: number; last30: number; pending: number };
  months: { month: string; clients: number; revenue: number }[];
  businessesByCountry: Tally; dossiersByCountry: Tally; dossiersByStatus: Tally;
  offers: { product: string; count: number; amount: number }[];
  financing?: { shared: number; active: number; opened: number; stopped: number; expired: number; byKind: { kind: FinanceRecipientKind; count: number }[]; byCountry: { country: string; shared: number; opened: number }[] };
  steering?: { avgDays: number | null; completionRate: number; stale: { id: string; title: string; status: string; country: string; idleDays: number }[]; revenueByCountry: { key: string; amount: number }[] };
};
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
const OFFER: Record<string, string> = { FORMALISATION: 'Formalisation', TPE: 'Abonnement TPE', PME: 'Abonnement PME', MODIFICATION: 'Modification d’entreprise' };

function Bars({ rows, label }: { rows: Tally; label: (k: string) => string }) {
  const max = Math.max(1, ...rows.map(r => r.count));
  if (!rows.length) return <p className="adb-empty">Aucune donnée pour le moment.</p>;
  return <ul className="adb-bars">{rows.slice(0, 8).map(r => <li key={r.key}><span>{label(r.key)}</span><i style={{ width: `${(r.count / max) * 100}%` }} /><b>{r.count}</b></li>)}</ul>;
}

/** Staff-only steering dashboard: clients, revenue, files by country and popular offers. */
export function AdminDashboard() {
  const [d, setD] = useState<Dash | null>(null); const [err, setErr] = useState('');
  useEffect(() => { request<Dash>('/v2/admin/dashboard').then(setD).catch(e => setErr(e instanceof Error ? e.message : 'Tableau de bord indisponible.')); }, []);
  if (err) return <div className="one-r-error" role="alert">{err}</div>;
  if (!d) return <p>Chargement du tableau de bord…</p>;
  const maxRev = Math.max(1, ...d.months.map(m => m.revenue)), maxCli = Math.max(1, ...d.months.map(m => m.clients));
  return <section className="adb" aria-label="Tableau de bord">
    <h2>Tableau de bord</h2>
    <div className="adb-kpis">
      <div><span>Nouveaux clients (30 j)</span><strong>{d.clients.last30}</strong><small>{d.clients.total} au total</small></div>
      <div><span>Chiffre d’affaires (30 j)</span><strong>{fcfa(d.revenue.last30)}</strong><small>{fcfa(d.revenue.total)} au total</small></div>
      <div><span>Entreprises</span><strong>{d.businesses}</strong><small>{d.businessesByCountry.length} pays</small></div>
      <div><span>Paiements en attente</span><strong>{d.revenue.pending}</strong><small>Non confirmés par JoonaPay ou CinetPay</small></div>
    </div>
    <div className="adb-grid">
      <article><h3>6 derniers mois</h3><div className="adb-months">{d.months.map(m => <div key={m.month}><div className="adb-col"><i className="rev" style={{ height: `${(m.revenue / maxRev) * 100}%` }} title={fcfa(m.revenue)} /><i className="cli" style={{ height: `${(m.clients / maxCli) * 100}%` }} title={`${m.clients} clients`} /></div><span>{monthLabel(m.month)}</span></div>)}</div><p className="adb-legend"><i className="rev" /> Chiffre d’affaires <i className="cli" /> Nouveaux clients</p></article>
      <article><h3>Offres les plus vendues</h3>{d.offers.length ? <ul className="adb-offers">{d.offers.map(o => <li key={o.product}><span>{OFFER[o.product] ?? o.product}</span><b>{o.count} vente{o.count > 1 ? 's' : ''}</b><small>{fcfa(o.amount)}</small></li>)}</ul> : <p className="adb-empty">Aucun paiement confirmé pour le moment.</p>}</article>
      <article><h3>Dossiers de création par pays</h3><Bars rows={d.dossiersByCountry} label={countryName} /></article>
      <article><h3>Dossiers par étape</h3><Bars rows={d.dossiersByStatus} label={k => formalizationStageLabels[k] ?? STATUS_LABELS[k] ?? k} /></article>
      {d.steering && <article><h3>Pilotage des délais</h3><ul className="adb-offers"><li><span>Délai moyen jusqu’à l’immatriculation</span><b>{d.steering.avgDays === null ? '—' : `${d.steering.avgDays} j`}</b></li><li><span>Dossiers aboutis</span><b>{d.steering.completionRate} %</b></li><li><span>Dossiers sans mouvement depuis plus de 7 jours</span><b>{d.steering.stale.length}</b></li></ul></article>}
      {d.steering && <article><h3>Dossiers bloqués</h3>{d.steering.stale.length ? <ul className="adb-offers">{d.steering.stale.slice(0, 6).map(r => <li key={r.id}><span>{r.title} · {countryName(r.country)}</span><b>{r.idleDays} j</b><small>{formalizationStageLabels[r.status] ?? r.status}</small></li>)}</ul> : <p className="adb-empty">Aucun dossier bloqué.</p>}</article>}
      {d.steering && <article><h3>Chiffre d’affaires par pays</h3>{d.steering.revenueByCountry.length ? <ul className="adb-offers">{d.steering.revenueByCountry.map(r => <li key={r.key}><span>{countryName(r.key)}</span><b>{fcfa(r.amount)}</b></li>)}</ul> : <p className="adb-empty">Aucun paiement confirmé pour le moment.</p>}</article>}
      {d.financing && <article aria-label="Demandes de financement partagées"><h3>Demandes de financement partagées</h3><ul className="adb-offers">
        <li><span>Partagées</span><b>{d.financing.shared}</b></li><li><span>Ouvertes par le financeur</span><b>{d.financing.opened}</b></li>
        <li><span>Lien encore actif</span><b>{d.financing.active}</b></li><li><span>Arrêtées par l’entrepreneur</span><b>{d.financing.stopped}</b></li><li><span>Expirées</span><b>{d.financing.expired}</b></li>
        {d.financing.byKind.map(k => <li key={k.kind}><span>{FINANCE_RECIPIENT_LABEL[k.kind]}</span><b>{k.count}</b></li>)}
        {d.financing.byCountry.map(c => <li key={c.country}><span>{countryName(c.country)}</span><b>{c.shared}</b><small>{c.opened} ouverte{c.opened > 1 ? 's' : ''}</small></li>)}
      </ul><p className="adb-empty">{FINANCING_REQUESTS_NOTICE}</p></article>}
      <article><h3>Entreprises par pays</h3><Bars rows={d.businessesByCountry} label={countryName} /></article>
    </div>
  </section>;
}
