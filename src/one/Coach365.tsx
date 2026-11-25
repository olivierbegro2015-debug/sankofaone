// F07 COACH 365 on the client home, after the official registration: the current quarter's missions first, the
// rest folded. Rules in coach365.ts; buttons only open an existing screen or store « fait » for manual missions.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Sprout } from 'lucide-react';
import { request } from './api';
import './lot4Terms';
import { L } from './appI18n';
import type { Business, DocumentItem, LedgerEntry, RecordItem, Space } from './types';
import type { Ack } from './autopilot';
import { COACH_OWNER_LABEL, QUARTERS, coachPlan, type Mission, type Tool } from './coach365';

export function CoachPanel({ business, records, documents, journal, onOpen }: { business: Business; records: RecordItem[]; documents: DocumentItem[]; journal: LedgerEntry[]; onOpen: (space: Space, tool?: Tool) => void }) {
  const [acks, setAcks] = useState<Ack[]>([]);
  const [tax, setTax] = useState<{ status: string; regime: string | null } | null>(null);
  const [appts, setAppts] = useState<{ status: string }[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const base = `/v2/businesses/${business.id}`;
  const load = useCallback(() => {
    setError('');
    void request<Ack[]>(`${base}/autopilot`, { fresh: true }).then(setAcks).catch(() => setError(L('Lecture impossible.')));
    void request<{ status: string; regime: string | null }>(`${base}/tax-profile`).then(setTax).catch(() => setError(L('Lecture impossible.')));
    void request<{ status: string }[]>(`${base}/appointments`).then(setAppts).catch(() => setError(L('Lecture impossible.')));
  }, [base]);
  useEffect(() => { load(); }, [load]);
  const plan = useMemo(() => coachPlan({ business, records, documents, journal, taxProfile: tax, appointments: appts }, acks), [business, records, documents, journal, tax, appts, acks]);
  if (!plan) return null;
  async function ack(m: Mission, action: 'DONE' | 'REOPENED') {
    setBusy(m.key); setError('');
    try { await request(`${base}/autopilot`, { method: 'POST', body: JSON.stringify({ key: m.key, action }) }); setAcks(a => [...a, { key: m.key, action, at: new Date().toISOString() }]); }
    catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(''); }
  }
  const Row = ({ m }: { m: Mission }) => <li className={m.done ? 'is-done' : ''}>
    <span className="c5-coach-mark" aria-hidden>{m.done ? <Check size={13} /> : null}</span>
    <div><strong>{L(m.title)}</strong> <small>{L(m.why)}</small><small className="c5-auto-meta">{L(COACH_OWNER_LABEL[m.owner])}{m.auto ? ` · ${L('se coche tout seul')}` : ''}</small>
      <div className="c5-actions">
        {!m.done && <button type="button" className="c5-btn small" onClick={() => onOpen(m.target, m.tool)}>{L('Ouvrir')} <ArrowRight size={14} /></button>}
        {!m.auto && !m.done && <button type="button" className="c5-btn secondary small" disabled={busy === m.key} onClick={() => void ack(m, 'DONE')}><Check size={14} />{L('C’est fait')}</button>}
        {!m.auto && m.done && <button type="button" className="c5-btn secondary small" disabled={busy === m.key} onClick={() => void ack(m, 'REOPENED')}><RotateCcw size={14} />{L('À refaire')}</button>}
      </div>
    </div>
  </li>;
  const current = plan.missions.filter(m => m.quarter === plan.quarter);
  const others = QUARTERS.filter(q => q.n !== plan.quarter);
  const ms = plan.measures;
  return <section className="c5-panel c5-coach" aria-label={L('Mon année d’accompagnement')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><Sprout size={13} /> {L('Mon année d’accompagnement')}</p>
      <h2 className="c5-panel-title">{plan.finished ? L('Ta première année est terminée') : `${L('Trimestre')} ${plan.quarter} · ${L(QUARTERS[plan.quarter - 1]?.title ?? '')}`}</h2></div></div>
    <div className="c5-coach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ms.percent} aria-label={L('Missions faites')}><span style={{ width: `${ms.percent}%` }} /></div>
    <p className="c5-coach-measures"><span><b>{ms.done}</b>/{ms.total} {L('missions faites')}</span><span><b>{ms.appointments}</b> {L('rendez-vous')}</span><span><b>{ms.piecesDelivered}</b> {L('pièces ajoutées')}</span><span><b>{ms.unhandledAlerts}</b> {L('échéance(s) en retard')}</span></p>
    <ul className="c5-coach-list">{current.map(m => <Row key={m.key} m={m} />)}</ul>
    {error && <p role="alert" className="one-error">{error}</p>}
    <details className="c5-auto-more"><summary>{L('Les autres trimestres')}</summary>
      {others.map(q => <div key={q.n}><p className="c5-eyebrow">{L('Trimestre')} {q.n} · {L(q.title)}</p><ul className="c5-coach-list">{plan.missions.filter(m => m.quarter === q.n).map(m => <Row key={m.key} m={m} />)}</ul></div>)}
    </details>
    <small className="c5-auto-meta">{L('Conseils pour t’aider à bien démarrer : ce n’est pas un avis juridique ni une obligation d’abonnement.')}</small>
  </section>;
}
