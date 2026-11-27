// F04 « Mes tâches » on the client home: the first task in the place of « Ma prochaine action », the others below.
// Rules in autopilot.ts; the buttons only open a screen or store « fait / plus tard » (nothing is paid, filed or signed).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BellRing, Check, Clock3, Lightbulb } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import type { DocumentItem, RecordItem } from './types';
import { ESTIMATE_NOTE, OWNER_LABEL, autopilotTasks, type Ack, type AckAction, type Task } from './autopilot';
import './autopilotTerms';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function AutopilotPanel({ businessId, country, records, documents, onOpen, onSettings }: { businessId: string; country: string; records: RecordItem[]; documents: DocumentItem[]; onOpen: (t: Task) => void; onSettings: () => void }) {
  const [acks, setAcks] = useState<Ack[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => request<Ack[]>(`/v2/businesses/${businessId}/autopilot`, { fresh: true }).then(acks => { setAcks(acks); setError(''); }).catch(() => setError(L('Lecture impossible.'))), [businessId]);
  useEffect(() => { void load(); }, [load]);
  const tasks = useMemo(() => autopilotTasks({ records, documents, country }, acks), [records, documents, country, acks]);
  async function ack(t: Task, action: AckAction) {
    setBusy(t.key); setError('');
    try { await request(`/v2/businesses/${businessId}/autopilot`, { method: 'POST', body: JSON.stringify({ key: t.key, action }) }); setAcks(a => [...a, { key: t.key, action, at: new Date().toISOString() }]); }
    catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(''); }
  }
  const [first, ...rest] = tasks;
  const Meta = ({ t }: { t: Task }) => <small className="c5-auto-meta">
    {t.dueDate ? `${L('Pour le')} ${day(t.dueDate)} · ` : ''}{L(OWNER_LABEL[t.owner])} · {L('Source')} : {L(t.source)}
    {t.estimate && <> · <span className="c5-badge warm">{L(ESTIMATE_NOTE)}</span></>}
  </small>;
  const Buttons = ({ t, main }: { t: Task; main?: boolean }) => <div className="c5-actions">
    <button type="button" className={`c5-btn ${main ? '' : 'small'}`} onClick={() => onOpen(t)}>{L(t.action.label)} <ArrowRight size={main ? 16 : 14} /></button>
    {t.kind !== 'DOSSIER' && <button type="button" className="c5-btn secondary small" disabled={busy === t.key} onClick={() => void ack(t, 'DONE')}><Check size={14} />{L('C’est fait')}</button>}
    <button type="button" className="c5-btn secondary small" disabled={busy === t.key} onClick={() => void ack(t, 'SNOOZED')}><Clock3 size={14} />{L('Plus tard')}</button>
  </div>;
  return <section className="c5-panel c5-nba" aria-label={L('Mes tâches')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><Lightbulb size={13} /> {L('Ma prochaine action')}</p><h2 className="c5-panel-title">{first ? L(first.title) : L('Tout est à jour')}</h2></div></div>
    {first ? <>
      <p className="c5-note"><b>{L('Pourquoi ?')}</b> {L(first.why)}</p>
      <Meta t={first} />
      <Buttons t={first} main />
    </> : <p>{L('Aucune échéance proche ni action en attente.')}</p>}
    {error && <p role="alert" className="one-error">{error}</p>}
    {rest.length > 0 && <details className="c5-auto-more"><summary>{L('Mes autres tâches')} ({rest.length})</summary>
      <ul className="c5-auto-list">{rest.map(t => <li key={t.key}><strong>{L(t.title)}</strong> <small>{L(t.why)}</small><Meta t={t} /><Buttons t={t} /></li>)}</ul>
    </details>}
    <button type="button" className="c5-link-btn" onClick={onSettings}><BellRing size={13} /> {L('Choisir comment être prévenu')}</button>
  </section>;
}
