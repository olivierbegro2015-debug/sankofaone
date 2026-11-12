// SANKOFA ADAPT — one short hint above the four spaces, with its reason and a link to switch it off.
import { ArrowRight, Sparkles } from 'lucide-react';
import { L } from '../../appI18n';
import { trackUx } from '../../funnelTrack';
import type { ReactNode } from 'react';
import { NEUTRAL_ORDER, type AdaptOutput, type AdaptSpace } from '../behavior/adapt';
import type { Business, RecordItem } from '../../types';
import { useAdapt } from './useAdapt';
import '../v53Terms';

export function AdaptHint({ a, onResume, onSettings, onLater }: { a: AdaptOutput; onResume: () => void; onSettings: () => void; onLater: () => void }) {
  const reordered = a.order.join() !== NEUTRAL_ORDER.join();
  if (a.mode !== 'ADAPTED' || !a.hint || (!reordered && !a.resume)) return null;
  return <section className="c5-panel c5-adapt" aria-label={L('Suggestion adaptée')}>
    <p className="c5-eyebrow"><Sparkles size={13} /> {L('Suggestion adaptée')}</p>
    <p><strong>{L(a.hint)}</strong></p>
    <details><summary>{L('Pourquoi cet ordre ?')}</summary><p className="c5-note">{L(a.reason)} {L('Rien n’est masqué : les quatre espaces restent accessibles.')}</p></details>
    <div className="c5-actions">
      {a.resume && <><button type="button" className="c5-btn small" onClick={() => { trackUx('ux_draft_resumed', { ruleset: a.version }); onResume(); }}>{L('Reprendre mon dossier')} <ArrowRight size={15} /></button>
        <button type="button" className="c5-btn secondary small" onClick={onLater}>{L('Plus tard')}</button></>}
      <button type="button" className="c5-btn secondary small" onClick={onSettings}>{L('Revenir à l’affichage standard')}</button>
    </div>
  </section>;
}

/** Hint + the four spaces in the ADAPT order. Keeps the hook out of the parent's conditional rendering. */
export function AdaptiveSpaces({ userId, business, formalization, onResume, onSettings, children }: {
  userId: string; business: Business; formalization: RecordItem | undefined; onResume: () => void; onSettings: () => void;
  children: (order: readonly AdaptSpace[]) => ReactNode;
}) {
  const a = useAdapt(userId, business, formalization);
  return <>
    <AdaptHint a={a} onResume={() => { a.markResumeShown(); onResume(); }} onLater={a.markResumeShown} onSettings={onSettings} />
    {children(a.order)}
  </>;
}
