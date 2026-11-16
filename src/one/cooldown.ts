// Délai entre deux renvois (e-mail de confirmation, code) : bloque les clics répétés pendant l'envoi puis 30 secondes.
import { useEffect, useState } from 'react';

export const RESEND_COOLDOWN_MS = 30_000;
/** Secondes restantes avant de pouvoir renvoyer (0 = possible). */
export const cooldownLeft = (until: number, now: number): number => Math.max(0, Math.ceil((until - now) / 1000));

/** One guard per resend button: `run` refuses while sending or cooling down, then starts the 30 s wait after a success. */
export function useResendGuard(ms: number = RESEND_COOLDOWN_MS) {
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= until) clearInterval(t); }, 1000);
    return () => clearInterval(t);
  }, [until]);
  const left = cooldownLeft(until, now);
  const run = async (fn: () => Promise<void>) => {
    if (busy || cooldownLeft(until, Date.now()) > 0) return;
    setBusy(true);
    try { await fn(); const n = Date.now(); setNow(n); setUntil(n + ms); } finally { setBusy(false); }
  };
  /** Starts the wait without sending (e.g. right after the first code was sent by the main button). */
  const start = () => { const n = Date.now(); setNow(n); setUntil(n + ms); };
  return { busy, left, blocked: busy || left > 0, run, start };
}
