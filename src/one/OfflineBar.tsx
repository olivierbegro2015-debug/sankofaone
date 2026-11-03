import { useEffect, useState } from 'react';
import { flushQueue, pendingCount } from './api';
import { L } from './appI18n';

/** Bandeau hors ligne + synchronisation automatique au retour de la connexion. */
export function OfflineBar({ onSynced }: { onSynced?: () => void }) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [note, setNote] = useState('');
  useEffect(() => {
    setOnline(navigator.onLine); setPending(pendingCount());
    const sync = () => { setOnline(true); void flushQueue(); };
    const off = () => setOnline(false);
    const q = (e: Event) => setPending((e as CustomEvent<number>).detail);
    const done = (e: Event) => { const d = (e as CustomEvent<{ sent: number; failed: string[] }>).detail; setNote(d.failed.length ? `${d.sent - d.failed.length} action(s) synchronisée(s), ${d.failed.length} refusée(s) : ${d.failed[0]}` : `${d.sent} action(s) synchronisée(s).`); onSynced?.(); setTimeout(() => setNote(''), 8000); };
    window.addEventListener('online', sync); window.addEventListener('offline', off);
    window.addEventListener('one:queue', q); window.addEventListener('one:synced', done);
    if (navigator.onLine) void flushQueue();
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', off); window.removeEventListener('one:queue', q); window.removeEventListener('one:synced', done); };
  }, [onSynced]);
  if (online && !pending && !note) return null;
  return <div className={`one-offline ${online ? L("ok") : ''}`} role="status">
    {!online ? `Hors ligne : vous consultez les dernières données enregistrées.${pending ? ` ${pending} action(s) en attente d’envoi.` : ''}` : pending ? `Synchronisation de ${pending} action(s)…` : note}
  </div>;
}
