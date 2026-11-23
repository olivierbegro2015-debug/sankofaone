// Développer · Préparer le financement (F10 Trajectoire) : liste vérifiable, niveau explicable, plan 30/60/90 jours, partage révocable.
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { L } from './appI18n';
import { PassportShare } from './PassportShare';
import { AREA_LABEL, LEVEL_LABEL, NOT_A_CREDIT_DECISION, actionPlan, financeChecklist, readinessLevel, type FinanceArea, type FixTarget } from './trajectoire';
import './trajectoireTerms';
import type { Workspace } from './types';
import { useVaultDraft } from './useVaultDraft';

const keyFor = (userId: string, businessId: string) => `one-offline-cache:user:${userId}:guarantee:${businessId}`;
const AREAS = Object.keys(AREA_LABEL) as FinanceArea[];

export function FinanceTrajectory({ workspace, userId, onOpen }: { workspace: Workspace; userId: string; onOpen: (t: FixTarget) => void }) {
  const businessId = workspace.business.id;
  const [guarantee, setGuarantee] = useState(false);
  // Déclaration privée : gardée seulement dans le coffre chiffré de l'appareil, jamais en clair.
  const draft = useVaultDraft<{ guarantee: boolean }>(userId, businessId, 'guarantee', keyFor(userId, businessId));
  useEffect(() => { if (draft.loaded) setGuarantee(Boolean(draft.restored?.guarantee)); }, [draft.loaded, draft.restored]);
  const declare = (v: boolean) => { setGuarantee(v); draft.save({ guarantee: v }); };
  const items = useMemo(() => financeChecklist({ records: workspace.records, documents: workspace.documents, journal: workspace.journal ?? [], guaranteeDeclared: guarantee }), [workspace, guarantee]);
  const { level, met, total } = readinessLevel(items);
  const plan = actionPlan(items);
  const pct = Math.round((met / total) * 100);
  return <section className="bk" aria-labelledby="bk-title">
    <div className="bk-head">
      <div className="bk-text">
        <p className="bk-eyebrow">{L('Préparer le financement')}</p>
        <h2 id="bk-title">{L(LEVEL_LABEL[level])}</h2>
        <p>{L(NOT_A_CREDIT_DECISION)}</p>
      </div>
      <div className="bk-ring" style={{ ['--bk-pct' as string]: `${pct}%` }} role="img" aria-label={`${met} / ${total} ${L('points prêts')}`}>
        <span><strong>{met}</strong>/{total}</span>
      </div>
    </div>
    <div className="bk-areas">{AREAS.map(a => <div key={a} className="bk-area"><h3>{L(AREA_LABEL[a])}</h3>
      <ul>{items.filter(i => i.area === a).map(i => <li key={i.id} className={i.met ? 'done' : ''}>
        {i.met ? <Check size={14} aria-hidden /> : <span className="bk-dot" aria-hidden />}
        <span><b>{L(i.label)}</b><small>{L(i.rule)}</small>
          {i.id === 'guarantee' && <label className="bk-declare"><input type="checkbox" checked={guarantee} onChange={e => declare(e.target.checked)} />{L('J’ai un apport, une caution ou un bien à proposer')}</label>}
        </span>
      </li>)}</ul>
    </div>)}</div>
    {plan.length > 0 && <div className="bk-plan"><h3>{L('Mon plan')}</h3>
      <ol className="bk-steps">{plan.map(p => <li key={p.days}><b>{p.days}</b><span><strong>{L(`Dans ${p.days} jours`)}</strong>
        {p.actions.map(a => a.target === 'guarantee' ? <small key={a.id}>{L(a.fix)}</small>
          : <button key={a.id} type="button" className="bk-fix" onClick={() => onOpen(a.target)}>{L(a.fix)} <ArrowRight size={13} aria-hidden /></button>)}
      </span></li>)}</ol>
    </div>}
    {workspace.business.role === 'OWNER' && <div className="bk-share"><h3>{L('Partager avec ma banque')}</h3>
      <p>{L('Tu choisis quoi montrer et pour combien de temps. Tu peux arrêter le partage à tout moment.')}</p>
      <PassportShare businessId={businessId} purpose="FINANCING" />
    </div>}
  </section>;
}
