// Back office → Supervision: integrations really configured, rules to validate, machine translations to review.
import { useEffect, useState } from 'react';
import { AdminAiCosts } from './AdminAiCosts';
import { AlertTriangle, Bot, CheckCircle2, Languages, PlugZap, RefreshCw, Undo2, ScrollText } from 'lucide-react';
import { refundResultMessage } from './refundUi';
import { request } from './api';
import { L } from './appI18n';
import { RULE_SETS, countryIssues, isStale, machineTranslations } from './supervision';
import { integrationStatus } from './supervision.functions';
import { CinetpaySandboxPanel } from './CinetpaySandboxPanel';
import type { UiLang } from './i18n';

type AiMonitor = { days: number; truncated: boolean; total: number; outcomes: Record<string, number>; refusals: Record<string, number>; intents: Record<string, number>; sourceCoverage: number | null; uncertain: number; redactions: number; p50Ms: number | null; p95Ms: number | null; tokens: { input: number; output: number }; versions: Record<string, number>; budget?: { capUsd: number; spentUsd: number | null; level: 'OK' | 'ALERT_80' | 'ALERT_100' | 'UNKNOWN' } };
const OUTCOME_FR: Record<string, string> = { ANSWERED: 'répondues', REFUSED: 'refusées (règles)', DENIED: 'accès refusé', BUDGET: 'limite quotidienne', ERROR: 'erreurs' };
const REFUSAL_FR: Record<string, string> = { FAKE_OFFICIAL: 'faux document officiel', OTHER_BUSINESS: 'autre entreprise', INJECTION: 'contournement des règles', SECRET: 'secret technique', ACT_FOR_USER: 'agir à la place du client' };
const sec = (ms: number | null) => ms === null ? '—' : `${(ms / 1000).toFixed(1)} s`;

/** Enregistre un remboursement fait hors plateforme (administrateurs globaux ; règle du mois offert appliquée par le serveur). */
function RefundPanel() {
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const submit = async () => {
    if (!window.confirm(L('Marquer ce paiement comme remboursé ? Cette action reste dans l’historique.'))) return;
    setBusy(true); setMsg('');
    try { const r = await request<{ reward: 'NONE' | 'REVOKED' | 'KEPT_STARTED' }>('/v2/admin/payments/refund', { method: 'POST', body: JSON.stringify({ transactionId: ref.trim(), note: note.trim() }) }); setMsg(L(refundResultMessage(r.reward))); setRef(''); setNote(''); }
    catch (e) { setMsg(e instanceof Error ? e.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };
  return <section className="c5-panel"><div className="aux-section-title"><Undo2 size={20} /><h3>{L('Enregistrer un remboursement')}</h3></div>
    <p className="c5-note">{L('Le remboursement se fait chez JoonaPay ou CinetPay. Ici, on l’enregistre seulement.')}</p>
    <form onSubmit={e => { e.preventDefault(); void submit(); }}>
      <label className="c5-field">{L('Référence du paiement')}<input required minLength={6} maxLength={80} value={ref} onChange={e => setRef(e.target.value)} /></label>
      <label className="c5-field">{L('Raison')}<input required minLength={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="c5-actions"><button type="submit" className="c5-btn secondary small" disabled={busy}><Undo2 size={14} />{L('Marquer remboursé')}</button></div>
    </form>
    {msg && <p className="c5-note" role="status">{msg}</p>}
  </section>;
}

/** Assistant IA : trace minimisée sur 30 jours (aucun texte de conversation). */
function AiPanel() {
  const [m, setM] = useState<AiMonitor | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { void request<AiMonitor>('/v2/admin/ai-monitor').then(setM).catch(e => setErr(e instanceof Error ? e.message : L('Accès refusé.'))); }, []);
  const list = (o: Record<string, number>, labels: Record<string, string> = {}) => Object.entries(o).map(([k, n]) => `${L(labels[k] ?? k)} ${n}`).join(' · ') || '—';
  return <section className="c5-panel"><div className="aux-section-title"><Bot size={20} /><h3>{L('Assistant IA')} · {m?.days ?? 30} {L('jours')}</h3></div>
    {err ? <p className="one-error" role="alert">{err}</p> : !m ? <p className="c5-note">{L('Chargement…')}</p> : <table className="c5-usage"><tbody>
      <tr><td>{L('Échanges')}</td><td>{m.total} · {list(m.outcomes, OUTCOME_FR)}</td></tr>
      <tr><td>{L('Refus automatiques')}</td><td>{list(m.refusals, REFUSAL_FR)}</td></tr>
      <tr><td>{L('Réponses juridiques, fiscales ou tarifaires avec source ou incertitude')}</td><td>{m.sourceCoverage === null ? '—' : `${m.sourceCoverage} %`} · {m.uncertain} {L('avec mention « à confirmer »')}</td></tr>
      <tr><td>{L('Numéros officiels non vérifiés retirés')}</td><td>{m.redactions}</td></tr>
      <tr><td>{L('Temps de réponse')}</td><td>{L('médiane')} {sec(m.p50Ms)} · P95 {sec(m.p95Ms)}</td></tr>
      <tr><td>{L('Volume traité')}</td><td>{m.tokens.input.toLocaleString()} {L('jetons lus')} · {m.tokens.output.toLocaleString()} {L('jetons écrits')}</td></tr>
      {m.budget && <tr><td>{L('Plafond du mois (alerte seulement)')}</td><td>{m.budget.spentUsd === null ? `${L('Coût inconnu : tarifs réels à renseigner')} · ${L('plafond')} ${m.budget.capUsd} USD` : `${m.budget.spentUsd} / ${m.budget.capUsd} USD`}{m.budget.level === 'ALERT_80' && <span className="c5-badge warm" role="status">{L('80 % atteint')}</span>}{m.budget.level === 'ALERT_100' && <span className="c5-badge warm" role="alert">{L('Plafond dépassé — Djeli continue')}</span>}</td></tr>}
      <tr><td>{L('Versions en service')}</td><td>{list(m.versions)}</td></tr>
    </tbody></table>}
  </section>;
}

export function AdminSupervision() {
  const [integrations, setIntegrations] = useState<Awaited<ReturnType<typeof integrationStatus>> | null>(null);
  const [error, setError] = useState('');
  const [lang, setLang] = useState<UiLang>('en');
  useEffect(() => { void integrationStatus().then(setIntegrations).catch(e => setError(e instanceof Error ? e.message : L('Accès refusé.'))); }, []);
  const [recon, setRecon] = useState('');
  const [reconBusy, setReconBusy] = useState(false);
  /** Revérifie chez JoonaPay et CinetPay les paiements restés en attente ; seul un statut confirmé par le prestataire change la base. */
  const reconcile = async () => {
    setReconBusy(true); setRecon('');
    try { const r = await request<{ checked: number; paid: number; failed: number; stillPending: number; withoutReference: number; errors: number }>('/v2/admin/payments/reconcile', { method: 'POST', body: '{}' }); setRecon(`${r.checked} ${L('revérifiés')} · ${r.paid} ${L('payés')} · ${r.failed} ${L('échoués')} · ${r.stillPending} ${L('toujours en attente')} · ${r.withoutReference} ${L('sans référence de paiement')}${r.errors ? ` · ${r.errors} ${L('erreurs')}` : ''}`); }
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
    {integrations?.some(i => i.id === 'cinetpay' && i.label === 'CinetPay v1 — essais sandbox') && <CinetpaySandboxPanel />}
    <RefundPanel />
    <AiPanel />
    <AdminAiCosts />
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
