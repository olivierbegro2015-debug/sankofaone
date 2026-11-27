import { Children, Fragment, isValidElement, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';

function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap(child => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) return flatten(child.props.children);
    return [child];
  });
}

/** Keep controlled fields mounted; validate each short step before the final review. */
export function GuidedFields({ children, onReady }: { children: ReactNode; onReady: (ready: boolean) => void }) {
  const all = flatten(children);
  // Explanatory notes (className « one-r-note ») are not questions: they stay visible and never make an empty step.
  const isNote = (c: ReactNode) => isValidElement<{ className?: string }>(c) && typeof c.props.className === 'string' && c.props.className.split(' ').includes('one-r-note');
  const notes = all.filter(isNote);
  const fields = all.filter(c => !isNote(c));
  const count = Math.ceil(fields.length / 3);
  const [step, setStep] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const review = step >= count;
  function move(next: number) {
    if (next > step && !review) {
      const controls = box.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-active="true"] input, [data-active="true"] select, [data-active="true"] textarea');
      for (const control of controls ?? []) if (!control.reportValidity()) return;
    }
    setStep(next); onReady(next >= count);
  }
  return <div ref={box} className="one-guided-fields">
    <div className="flex flex-wrap items-center justify-between gap-3 py-3" aria-live="polite"><strong>{review ? L('Vérifie avant de confirmer') : `${L('Étape')} ${step + 1} / ${count}`}</strong><span className="text-sm text-muted-foreground">{review ? <Check size={20} /> : (n => `${n} ${L(n === 1 ? 'information' : 'informations')}`)(Math.min(3, fields.length - step * 3))}</span></div>
    <div className="one-r-form-grid">{fields.map((field, i) => {
      const active = review || Math.floor(i / 3) === step;
      return <div key={i} hidden={!active} data-active={active} className="one-r-full">{field}</div>;
    })}{notes.map((n, i) => <div key={`note-${i}`} className="one-r-full">{n}</div>)}</div>
    <div className="flex flex-wrap justify-between gap-3 py-4">
      <Button type="button" variant="outline" disabled={step === 0} onClick={() => move(Math.max(0, step - 1))}><ArrowLeft size={18} />{L('Retour')}</Button>
      {!review && <Button type="button" onClick={() => move(step + 1)}>{step === count - 1 ? L('Vérifier') : L('Continuer')}<ArrowRight size={18} /></Button>}
    </div>
  </div>;
}