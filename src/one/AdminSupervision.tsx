// Back office → Supervision: integrations really configured, rules to validate, machine translations to review.
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Languages, PlugZap, RefreshCw, ScrollText } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { RULE_SETS, countryIssues, isStale, machineTranslations } from './supervision';
import { integrationStatus } from './supervision.functions';
import type { UiLang } from './i18n';

export function AdminSupervision() {
  const [integrations, setIntegrations] = useState<Awaited<ReturnType<typeof integrationStatus>> | null>(null);
  const [error, setError] = useState('');
  const [lang, setLang] = useState<UiLang>('en');
  useEffect(() => { void integrationStatus().then(setIntegrations).catch(e => setError(e instanceof Error ? e.message : L('Accès refusé.'))); }, []);
  const [recon, setRecon] = useState('');
  const [reconBusy, setReconBusy] = useState(false);
  /** Revérifie chez JoonaPay les paiements restés en attente ; seul un statut confirmé par JoonaPay change la base. */
  const reconcile = async () => {
    setReconBusy(true); setRecon('');
    try { const r = await request<{ checked: number; paid: number; failed: number; stillPending: number; withoutReference: number; errors: number }>('/v2/admin/payments/reconcile', { method: 'POST', body: '{}' }); setRecon(`${r.checked} ${L('revérifiés')} · ${r.paid} ${L('payés')} · ${r.failed} ${L('échoués')} · ${r.stillPending} ${L('toujours en attente')} · ${r.withoutReference} ${L('sans référence JoonaPay')}${r.errors ? ` · ${r.errors} ${L('erreurs')}` : ''}`); }
    catch (e) { setRecon(e instanceof Error ? e.message : L('Rapprochement impossible.')); }
    finally { setReconBusy(false); }
  };
  const issues = countryIssues();
  const mt = machineTranslations(lang);
  return <div className="c5-supervision">
    <section className="c5-panel"><div className="aux-section-title"><PlugZap size={20} /><h3>{L('Intégrations')}</h3></div>
      {error ? <p className="one-error" role="alert">{error}</p> : !integrations ? <p className="c5-note">{L('Chargement…')}</p> : <table className="c5-usage"><tbody>
        {integrations.map(i => <tr key={i.id}><td>{i.ready ? <CheckCircle2 size={15} className="ok" /> : <AlertTriangle size={15} className="warn" />} {L(i.label)}</td><td>{i.ready ? L('Opérationnel') : `${L('Indisponible')} · ${L(i.needs)}`}</td></tr>)}
      </tbody></table>}
      <div className="c5-actions"><button type="button" className="c5-btn secondary small" disabled={reconBusy} onClick={() => void reconcile()}><RefreshCw size={14} />{L('Rapprocher les paiements en attente')}</button></div>
      {recon && <p className="c5-note" role="status">{recon}</p>}
    </section>
    <section className="c5-panel"><div className="aux-section-title"><ScrollText size={20} /><h3>{L('Versions des règles')}</h3></div>
      <table className="c5-usage"><tbody>{RULE_SETS.map(r => <tr key={r.id}><td>{L(r.label)}</td><td>{r.checkedOn}</td><td>{isStale(r.checkedOn) ? L('À revoir') : L('À jour')}</td></tr>)}</tbody></table>
    </section>
    <section className="c5-panel"><div className="aux-section-title"><AlertTriangle size={20} /><h3>{L('Règles nationales à valider')} · {issues.length}</h3></div>
      {issues.length === 0 ? <p className="c5-note">{L('Aucune règle en attente.')}</p> : <table className="c5-usage"><tbody>{issues.map(r => <tr key={r.country}><td>{r.name}</td><td>{r.issues.map(x => L(x)).join(' · ')}</td></tr>)}</tbody></table>}
    </section>
    <section className="c5-panel"><div className="aux-section-title"><Languages size={20} /><h3>{L('Traductions automatiques à relire')}</h3></div>
      <label className="c5-field">{L('Langue')}<select value={lang} onChange={e => setLang(e.target.value as UiLang)}>{(['en', 'pt', 'es', 'ar', 'fr'] as UiLang[]).map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</select></label>
      <p className="c5-note">{mt.reduce((n, r) => n + r.count, 0)} {L('textes officiels affichés par traduction automatique, dans')} {mt.length} {L('pays. Les noms de pièces et d’administrations doivent être relus par un locuteur avant usage officiel.')}</p>
      <table className="c5-usage"><tbody>{mt.slice(0, 20).map(r => <tr key={r.country}><td>{r.name}</td><td>{r.count}</td></tr>)}</tbody></table>
    </section>
  </div>;
}
