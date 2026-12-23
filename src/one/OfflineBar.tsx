import { useEffect, useState } from 'react';
import { currentUserId } from './api';
import { L } from './appI18n';
import { pendingSummary, carnetDraftCount } from './offlineVault';

/** Bandeau réseau V5.4 : aucune synchronisation automatique ; les brouillons chiffrés s'envoient depuis « Hors connexion ». */
export function OfflineBar({ onSynced }: { onSynced?: () => void }) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [attention, setAttention] = useState(0);
  const [note, setNote] = useState('');
  useEffect(() => {
    let live = true;
    const count = async () => { const uid = await currentUserId().catch(() => ''); if (!uid || !live) return; const s = await pendingSummary(uid); if (live) { setPending(s.pending + await carnetDraftCount(uid)); setAttention(s.attention); } };
    setOnline(navigator.onLine); void count();
    const on = () => { setOnline(true); void count(); };
    const off = () => setOnline(false);
    const vault = () => void count();
    const done = (e: Event) => { const d = (e as CustomEvent<{ sent: number }>).detail; setNote(`${d?.sent ?? 0} ${L('brouillon(s) enregistré(s) sur le serveur.')}`); onSynced?.(); setTimeout(() => live && setNote(''), 8000); };
    addEventListener('online', on); addEventListener('offline', off); addEventListener('one:vault', vault); addEventListener('one:synced', done);
    return () => { live = false; removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('one:vault', vault); removeEventListener('one:synced', done); };
  }, [onSynced]);
  if (online && !pending && !note) return null;
  const goSync = () => { try { sessionStorage.setItem('one-settings-tab', 'offline'); } catch { /* ignore */ } dispatchEvent(new Event('one:open-offline')); location.hash = 'settings'; };
  return <div className={`one-offline ${online ? 'ok' : ''}`} role="status">
    {!online ? `${L('Hors connexion : les pages ont besoin d’Internet ; ton carnet ouvert et tes brouillons chiffrés restent disponibles.')}${pending ? ` ${pending} ${L('brouillon(s) local(aux) non transmis.')}` : ''}`
      : pending ? <>{pending} {L('brouillon(s) local(aux) non transmis')}{attention ? ` (${attention} ${L('à vérifier')})` : ''}. <button type="button" className="one-offline-link" onClick={goSync}>{L('Ouvrir « Hors connexion »')}</button></> : note}
  </div>;
}
