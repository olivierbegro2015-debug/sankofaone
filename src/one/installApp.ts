/**
 * « Installer l'appli » (PWA): which choice to show. The browser's own install offer is kept
 * as soon as it arrives, so a later tap can open it; nothing is installed without that tap.
 */
import { useEffect, useState } from 'react';

export type InstallState = 'installed' | 'prompt' | 'ios' | 'manual';

export function installState(o: { standalone: boolean; hasPrompt: boolean; ios: boolean }): InstallState {
  if (o.standalone) return 'installed';
  if (o.hasPrompt) return 'prompt';
  return o.ios ? 'ios' : 'manual';
}

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let deferred: PromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const notify = () => { for (const f of listeners) f(); };

let listening = false;
/** Starts keeping the browser's install offer (called once at app start; safe to call again). */
export function listenForInstallOffer() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as PromptEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; installedNow = true; notify(); });
}

function read(): InstallState {
  const standalone = installedNow || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return installState({ standalone, hasPrompt: !!deferred, ios });
}

export function useInstallApp(): { state: InstallState | null; install: () => Promise<boolean> } {
  const [state, setState] = useState<InstallState | null>(null);
  useEffect(() => { listenForInstallOffer(); const f = () => setState(read()); f(); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  const install = async () => {
    const e = deferred; if (!e) return false;
    deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    setState(read());
    return outcome === 'accepted';
  };
  return { state, install };
}
