// Client home: justified next action, activity status and trust passport (rules in guidance.ts).
import { PassportShare } from './PassportShare';
import { ArrowRight, BadgeCheck, Lightbulb } from 'lucide-react';
import { L } from './appI18n';
import type { Business, DocumentItem, RecordItem } from './types';
import { intentBadge } from './intake';
import { ACTIVITY_STATUS_LABEL, TRUST_LABEL, activityStatus, nextBestAction, trustPassport, type NextAction } from './guidance';

export function ActivityStatusBadge({ records, intent }: { records: RecordItem[]; intent?: Business['initialIntent'] }) {
  const s = activityStatus(records);
  // P06: the self-declared situation is shown as such; only a recorded official proof says « immatriculée ».
  const declared = intentBadge(intent, s === 'REGISTERED');
  return <span className={`c5-badge ${s === 'REGISTERED' ? '' : 'warm'} c5-activity-status`}>{L(declared ?? ACTIVITY_STATUS_LABEL[s])}</span>;
}

export function NextActionPanel({ records, documents, onOpen }: { records: RecordItem[]; documents: DocumentItem[]; onOpen: (a: NextAction) => void }) {
  const a = nextBestAction(records, documents);
  return <section className="c5-panel c5-nba" aria-label={L('Ma prochaine action')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><Lightbulb size={13} /> {L('Ma prochaine action')}</p><h2 className="c5-panel-title">{L(a.title)}</h2></div></div>
    <p className="c5-note"><b>{L('Pourquoi ?')}</b> {L(a.reason)}</p>
    {a.id !== 'ok' && <div className="c5-actions"><button className="c5-btn" onClick={() => onOpen(a)}>{L('J’y vais')} <ArrowRight size={16} /></button></div>}
  </section>;
}

export function TrustPassport({ records, documents, shareFor }: { records: RecordItem[]; documents: DocumentItem[]; shareFor?: string | undefined }) {
  const items = trustPassport(records, documents);
  return <section className="c5-panel c5-trust" aria-label={L('Passeport de confiance')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow"><BadgeCheck size={13} /> {L('Passeport de confiance')}</p><h2 className="c5-panel-title">{L('Ce qui est prouvé sur ton activité')}</h2></div></div>
    <ul className="c5-trust-list">{items.map(i => <li key={i.id} className={`lvl-${i.level.toLowerCase()}`}><span>{L(i.label)}</span><span className="c5-trust-level">{L(TRUST_LABEL[i.level])}</span></li>)}</ul>
    {shareFor && <PassportShare businessId={shareFor} />}
  </section>;
}
