// A screen that could not load its data must say so, instead of showing « nothing here ».
// Components call reportLoadError in their catch; the shell shows one shared, dismissible notice.
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { L } from './appI18n';

const EVENT = 'sankofa:load-error';

export function reportLoadError(error: unknown): void {
  if (typeof window === 'undefined') return;
  const detail = error instanceof Error && error.message ? error.message : '';
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

export function LoadErrorNotice() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    const on = (e: Event) => setMessage((e as CustomEvent<string>).detail || L('Chargement impossible.'));
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  if (!message) return null;
  return <div role="alert" className="c5-panel" style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', borderColor: 'var(--destructive)' }}>
    <span><strong>{L('Une partie de la page n’a pas pu être chargée.')}</strong> {message} {L('Réessaie dans un instant.')}</span>
    <button type="button" className="c5-iconbtn" aria-label={L('Fermer')} onClick={() => setMessage('')}><X size={16} /></button>
  </div>;
}
