import { useEffect, useState } from 'react';
import { offlineOwnerHint, offlineStats, unlockedOwner } from './offlineVault';

/** V5.4: honest network status. No automatic replay of old untrusted localStorage writes. */
export function OfflineBar({ onSynced: _onSynced }: { onSynced?: () => void }) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [oldest, setOldest] = useState<number | null>(null);
  useEffect(() => {
    const update = () => {
      const owner = unlockedOwner() ?? offlineOwnerHint();
      if (!owner) { setPending(0); setOldest(null); return; }
      void offlineStats(owner).then(s => { setPending(s.pending); setOldest(s.oldest); }).catch(() => {});
    };
    const on = () => { setOnline(true); update(); };
    const off = () => { setOnline(false); update(); };
    setOnline(navigator.onLine); update();
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('one:offline-vault', update);
    return () => {
      window.removeEventListener('online', on); window.removeEventListener('offline', off);
      window.removeEventListener('one:offline-vault', update);
    };
  }, []);
  if (online && !pending) return null;
  return <div className="one-offline" role="status">
    {online ? `${pending} brouillon(s) chiffré(s) à synchroniser manuellement dans Paramètres.`
      : `Sans connexion : seuls les résumés autorisés déjà chiffrés sur cet appareil sont consultables. ${pending ? pending + ' brouillon(s) non transmis.' : ''}`}
    {oldest && !online ? ` Dernière sauvegarde : ${new Date(oldest).toLocaleString('fr-FR')}.` : ''}
  </div>;
}
