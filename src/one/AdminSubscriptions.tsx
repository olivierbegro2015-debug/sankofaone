// Lot E : tableau « Abonnements et fidélisation » (lecture seule, périmètre pays de l'administrateur).
import { useEffect, useState } from 'react';
import { Repeat } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import type { SubStats } from './subscriptionStats';

export function AdminSubscriptions() {
  const [data, setData] = useState<(SubStats & { scope: string; computedAt: string }) | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { request<SubStats & { scope: string; computedAt: string }>('/v2/admin/subscriptions', { fresh: true }).then(setData).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  const n = (v: number) => v.toLocaleString(appLocale());
  return <section className="c5-panel" aria-labelledby="subs-title">
    <h2 id="subs-title" className="c5-panel-title"><Repeat size={18} /> {L('Abonnements et fidélisation')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {!data && !error && <p className="c5-note">{L('Chargement…')}</p>}
    {data && <>
      <dl className="one-plans-status">
        <div><dt>{L('Abonnés TPE')}</dt><dd>{n(data.tpe)}</dd></div>
        <div><dt>{L('Abonnés PME')}</dt><dd>{n(data.pme)}</dd></div>
        <div><dt>{L('En grâce (3 jours)')}</dt><dd>{n(data.grace)}</dd></div>
        <div><dt>{L('En pause')}</dt><dd>{n(data.paused)}</dd></div>
        <div><dt>{L('Renouvellement arrêté')}</dt><dd>{n(data.stopping)}</dd></div>
        <div><dt>{L('Encaissé sur 30 jours')}</dt><dd>{n(data.revenue30)} FCFA</dd></div>
        <div><dt>{L('Départs sur 30 jours')}</dt><dd>{n(data.lost30)}</dd></div>
        <div><dt>{L('Revenu récurrent mensuel')}</dt><dd>{n(data.mrr)} FCFA</dd></div>
        <div><dt>{L('Taux de départ sur 30 jours')}</dt><dd>{data.churn30 === null ? '—' : `${data.churn30} %`}</dd></div>
        {data.retention.map(r => <div key={r.days}><dt>{L('Encore abonnés après')} {r.days} {L('jours')}</dt><dd>{r.rate === null ? '—' : `${r.rate} % (${n(r.kept)}/${n(r.cohort)})`}</dd></div>)}
      </dl>
      <p className="c5-note">{L('Entreprises de test exclues.')} {L('Périmètre')} : {data.scope === 'ALL' ? L('tous les pays') : data.scope} · {new Date(data.computedAt).toLocaleString(appLocale())}</p>
    </>}
  </section>;
}
