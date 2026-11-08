// Client home: justified next action, activity status and trust passport (rules in guidance.ts).
import { ArrowRight, BadgeCheck, Lightbulb } from 'lucide-react';
import { L } from './appI18n';
import type { DocumentItem, RecordItem } from './types';
import { ACTIVITY_STATUS_LABEL, TRUST_LABEL, activityStatus, nextBestAction, trustPassport, type NextAction } from './guidance';

export function ActivityStatusBadge({ records }: { records: RecordItem[] }) {
  const s = activityStatus(records);
  return <span className={`c5-badge ${s === 'REGISTERED' ? '' : 'warm'} c5-activity-status`}>{L(ACTIVITY_STATUS_LABEL[s])}</span>;
}

export function NextActionPanel({ records, documents, onOpen }: { records: RecordItem[]; documents: DocumentItem[]; onOpen: (a: NextAction) => void }) {
  const a = nextBestAction(records, documents);
  return <section className="c5-panel c5-nba" aria-label={L('Ma prochaine action')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><Lightbulb size={13} /> {L('Ma prochaine action')}</p><h2 className="c5-panel-title">{L(a.title)}</h2></div></div>
    <p className="c5-note"><b>{L('Pourquoi ?')}</b> {L(a.reason)}</p>
    {a.id !== 'ok' && <div className="c5-actions"><button className="c5-btn" onClick={() => onOpen(a)}>{L('J’y vais')} <ArrowRight size={16} /></button></div>}
  </section>;
}

export function TrustPassport({ records, documents }: { records: RecordItem[]; documents: DocumentItem[] }) {
  const items = trustPassport(records, documents);
  return <section className="c5-panel c5-trust" aria-label={L('Passeport de confiance')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><BadgeCheck size={13} /> {L('Passeport de confiance')}</p><h2 className="c5-panel-title">{L('Ce qui est prouvé sur ton activité')}</h2></div></div>
    <ul className="c5-trust-list">{items.map(i => <li key={i.id} className={`lvl-${i.level.toLowerCase()}`}><span>{L(i.label)}</span><span className="c5-trust-level">{L(TRUST_LABEL[i.level])}</span></li>)}</ul>
    <p className="c5-note">{L('Indicateur interne Sankofa One : ce n’est ni une certification, ni une garantie de crédit.')}</p>
  </section>;
}
