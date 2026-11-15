// V5.1 § 12 — management funnel (staff only): informal → formalised → active, per country, channel and intent.
// Figures come from funnelReport (funnel.ts): tests excluded, PENDING ≠ paid, APPROVED ≠ registered.
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv } from './downloadCsv';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import type { FunnelReport } from './funnel';
import { FEATURES } from './featureFlags';
import { MIN_GROUP, V53_KPI_VERSION } from './v53/kpis';
import { EXPERIMENTS } from './v53/experiments/experiments';
import { RECOVERY_MIN_GROUP, type RecoveryReport } from './recovery';

const INTENT_LABEL: Record<string, string> = { ALREADY_OPERATING: 'J’ai une activité', NEW_ACTIVITY: 'Créer une activité', ALREADY_REGISTERED: 'Déjà enregistrée', 'non renseigné': 'Non renseigné' };
const CHANNEL_LABEL: Record<string, string> = { web: 'Web', mobile: 'Mobile', whatsapp: 'WhatsApp', partner: 'Partenaire', 'non renseigné': 'Non renseigné' };

export function AdminFunnel() {
  const [r, setR] = useState<(FunnelReport & { truncated?: boolean; recovery?: RecoveryReport }) | null>(null); const [err, setErr] = useState('');
  useEffect(() => { request<FunnelReport & { truncated?: boolean; recovery?: RecoveryReport }>('/v2/admin/funnel').then(setR).catch(e => setErr(e instanceof Error ? e.message : L('Entonnoir indisponible.'))); }, []);
  if (err) return <div className="one-r-error" role="alert">{err}</div>;
  if (!r) return <p className="c5-note">{L('Chargement…')}</p>;
  const max = Math.max(1, ...r.stages.map(s => s.count));
  return <>
    <section className="c5-panel">
      <div className="c5-panel-head"><h2 className="c5-panel-title">{L('Entonnoir informel → formalisé → actif')}</h2><button type="button" className="c5-btn secondary small" onClick={() => void downloadCsv('funnel').catch(e => setErr(e.message))}><Download size={14} />{L('Exporter en CSV')}</button></div>
      <ul className="adb-bars">{r.stages.map(s => <li key={s.id}><span>{L(s.label)}</span><i style={{ width: `${(s.count / max) * 100}%` }} /><b>{s.count}</b></li>)}</ul>
      <p className="c5-note">{L('Données réelles uniquement')} · {r.excludedTests} {L('lignes de test exclues')} · {r.version}</p>
      {r.truncated && <p className="one-r-error" role="status">{L('Résultats incomplets : il y a trop de lignes, les chiffres sont partiels.')}</p>}
    </section>
    <div className="c5-cards c5-counters">{r.rates.map(x => <div key={x.id} className="c5-card c5-counter"><span>{L(x.label)}</span><strong>{x.value === null ? '—' : `${x.value} %`}</strong></div>)}</div>
    <div className="c5-split">
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Par intention')}</h2>
        <div className="c5-rows">{r.byIntent.map(x => <div key={x.key} className="c5-row"><span>{L(INTENT_LABEL[x.key] ?? x.key)}</span><span>{x.selected} {L('choix')} · {x.businesses} {L('activités')}</span></div>)}</div></section>
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Par canal')}</h2>
        <div className="c5-rows">{r.byChannel.map(x => <div key={x.key} className="c5-row"><span>{L(CHANNEL_LABEL[x.key] ?? x.key)}</span><span>{x.diagnostics} {L('diagnostics')} · {x.businesses} {L('activités')}</span></div>)}</div></section>
    </div>
    <section className="c5-panel"><h2 className="c5-panel-title">{L('Par pays')}</h2>
      {!r.byCountry.length ? <p className="c5-note">{L('Aucune donnée pour le moment.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Pays')}</th><th>{L('Diagnostics')}</th><th>{L('Activités')}</th><th>{L('Dossiers')}</th><th>{L('Payés')}</th><th>{L('Immatriculés')}</th></tr></thead>
        <tbody>{r.byCountry.map(c => <tr key={c.key}><td>{countryName(c.key)}</td><td>{c.diagnostics}</td><td>{c.businesses}</td><td>{c.dossiers}</td><td>{c.paid}</td><td>{c.registered}</td></tr>)}</tbody>
      </table></div>}
    </section>
    {FEATURES.v53_kpis && r.v53 && <section className="c5-panel"><h2 className="c5-panel-title">{L('Indicateurs V5.3')}</h2>
      <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Indicateur')}</th><th>{L('Définition')}</th><th>{L('Numérateur')}</th><th>{L('Dénominateur')}</th><th>{L('Taux')}</th></tr></thead>
        <tbody>{r.v53.map(k => <tr key={k.id}><td>{L(k.label)}</td><td>{L(k.definition)}</td>{k.masked ? <td colSpan={3}>{L('Effectif trop faible')} (&lt; {MIN_GROUP})</td> : <><td>{k.numerator}</td><td>{k.denominator}</td><td>{k.value === null ? '—' : `${k.value} %`}</td></>}</tr>)}</tbody>
      </table></div>
      <p className="c5-note">{V53_KPI_VERSION} · {L('Cibles à valider par mesure terrain, jamais des résultats promis.')}</p>
    </section>}
    {r.recovery && <section className="c5-panel"><h2 className="c5-panel-title">{L('Dossier express : où les gens s’arrêtent')}</h2>
      <div className="c5-table-wrap"><table className="c5-table"><thead><tr><th>{L('Étape')}</th><th>{L('Parcours arrivés')}</th><th>{L('Depuis l’étape d’avant')}</th></tr></thead>
        <tbody>{r.recovery.steps.map(x => <tr key={x.step}><td>{L(x.step)}</td><td>{x.journeys ?? `< ${RECOVERY_MIN_GROUP}`}</td><td>{x.fromPrevious === null ? '—' : `${x.fromPrevious} %`}</td></tr>)}</tbody></table></div>
      <div className="c5-rows">
        <div className="c5-row"><span>{L('Enregistrements en échec')}</span><span>{r.recovery.saveFailures ?? `< ${RECOVERY_MIN_GROUP}`}</span></div>
        <div className="c5-row"><span>{L('Bloqués à la vérification')}</span><span>{r.recovery.blockedAtValidation ?? `< ${RECOVERY_MIN_GROUP}`}</span></div>
        <div className="c5-row"><span>{L('Brouillons repris')}</span><span>{r.recovery.resumed ?? `< ${RECOVERY_MIN_GROUP}`}</span></div>
      </div>
      <p>{L('Comptés par parcours, jamais par personne ; tests exclus.')} · {r.recovery.version}</p>
    </section>}
    {FEATURES.v53_kpis && <section className="c5-panel"><h2 className="c5-panel-title">{L('Tests A/B prévus — tous arrêtés')}</h2>
      <div className="c5-rows">{EXPERIMENTS.map(x => <div key={x.id} className="c5-row"><span><strong>{x.id}</strong> · {L(x.control)} → {L(x.variant)}<small>{L('Mesure principale')} : {L(x.primary)}</small></span><span className="c5-badge warm">{L('Arrêté')}</span></div>)}</div>
      <p className="c5-note">{L('Aucun test ne démarre sans protocole validé ni consentement. Un test ne peut changer que le texte, la mise en page ou l’ordre, jamais un prix, un frais public, un statut ou un document juridique.')}</p>
    </section>}
  </>;
}
