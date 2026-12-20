// Verrou après 15 minutes sans geste humain, pour les comptes qui voient les dossiers d'autres personnes (C01.02).
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { LockKeyhole } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { L } from './appI18n';
import { HUMAN_EVENTS, IDLE_LOCK_MS, idleExpired, readLastHuman, writeLastHuman } from './idleLock';
import { lockIdleSession } from './idleLock.functions';

/** Un essai peut raccourcir le délai sur son appareil, jamais l'allonger. */
const shorter = (limit: number) => { try { const v = Number(localStorage.getItem('sankofa.idleLockTestMs')); return v >= 1000 && v < limit ? v : limit; } catch { return limit; } };

export function IdleLock({ enabled, limitMs: wanted = IDLE_LOCK_MS }: { enabled: boolean; limitMs?: number }) {
  const lock = useServerFn(lockIdleSession);
  const [locked, setLocked] = useState(false);
  const last = useRef(0);
  const [limitMs] = useState(() => shorter(wanted));
  useEffect(() => {
    if (!enabled || locked) return;
    last.current = Date.now(); writeLastHuman(last.current);
    let written = last.current;
    const human = () => { last.current = Date.now(); if (last.current - written > 10_000) { written = last.current; writeLastHuman(written); } };
    const check = () => {
      if (!idleExpired(readLastHuman(last.current), Date.now(), limitMs)) return;
      setLocked(true);
      // Le serveur retire d'abord la preuve du second code ; sans second code, le compte est déconnecté.
      void lock().then(r => { if (!r.ok || !r.secondCode) return supabase.auth.signOut({ scope: 'local' }); return undefined; }).catch(() => supabase.auth.signOut({ scope: 'local' })).catch(() => {});
    };
    HUMAN_EVENTS.forEach(e => addEventListener(e, human, { passive: true, capture: true }));
    const timer = setInterval(check, Math.min(30_000, Math.max(1_000, limitMs / 4)));
    document.addEventListener('visibilitychange', check);
    return () => { HUMAN_EVENTS.forEach(e => removeEventListener(e, human, { capture: true })); clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [enabled, locked, limitMs, lock]);
  if (!locked) return null;
  return <div className="c5-idle-lock" role="alertdialog" aria-modal="true" aria-labelledby="c5-idle-title">
    <div className="c5-idle-card">
      <LockKeyhole size={28} aria-hidden />
      <h2 id="c5-idle-title">{L('Écran verrouillé')}</h2>
      <p>{L('Personne n’a touché l’écran depuis 15 minutes. Pour protéger les dossiers, reconnecte-toi.')}</p>
      <button type="button" className="c5-btn" autoFocus onClick={() => window.location.reload()}>{L('Me reconnecter')}</button>
    </div>
  </div>;
}
