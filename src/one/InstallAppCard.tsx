import { Download, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import { useInstallApp } from './installApp';
import './omniLot1Terms';

/** Settings › Hors connexion: install SANKOFA ONE as an app, without any store. */
export function InstallAppCard() {
  const { state, install } = useInstallApp();
  const [msg, setMsg] = useState('');
  if (!state) return null;
  return <div className="aux-panel aux-padded" style={{ marginBottom: 14 }}>
    <div className="aux-section-title"><Smartphone size={20} /><h3>{L('Installer l’appli')}</h3></div>
    {state === 'installed' && <p className="aux-body-copy">{L('SANKOFA ONE est déjà installée sur cet appareil.')}</p>}
    {state === 'prompt' && <>
      <p className="aux-body-copy">{L('Ajoute SANKOFA ONE à ton écran d’accueil, sans passer par une boutique.')}</p>
      <Button type="button" onClick={() => { void install().then(ok => setMsg(ok ? L('C’est installé.') : L('Installation annulée.'))); }}><Download size={16} />{L('Installer l’appli')}</Button>
    </>}
    {state === 'ios' && <p className="aux-body-copy">{L('Sur iPhone : touche « Partager », puis « Sur l’écran d’accueil ».')}</p>}
    {state === 'manual' && <p className="aux-body-copy">{L('Dans le menu de ton navigateur, choisis « Installer l’appli » ou « Ajouter à l’écran d’accueil ».')}</p>}
    {msg && <p className="aux-small-copy" role="status">{msg}</p>}
    <p className="aux-small-copy">{L('Hors connexion, tu retrouves tes brouillons enregistrés. Les paiements, signatures et dépôts demandent toujours une connexion.')}</p>
  </div>;
}

/**
 * One-tap « Installer l’appli » shown in the top bar and the menu on every screen, only while the app is not installed.
 * Android/Chrome: opens the browser's own install window. iPhone or other browsers: shows the two gestures to do.
 */
export function InstallAppButton({ variant = 'icon', onDone }: { variant?: 'icon' | 'link'; onDone?: () => void }) {
  const { state, install } = useInstallApp();
  const [help, setHelp] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => { setMobile(window.matchMedia?.('(pointer: coarse)').matches ?? false); }, []);
  if (!state || state === 'installed' || (state === 'manual' && !mobile)) return null;
  const tap = () => {
    if (state === 'prompt') { void install().then(() => onDone?.()); return; }
    setHelp(true);
  };
  return <>
    {variant === 'icon'
      ? <button type="button" className="c5-iconbtn" aria-label={L('Installer l’appli')} title={L('Installer l’appli')} onClick={tap}><Download size={17} /></button>
      : <button type="button" className="c5-link" onClick={tap}><Smartphone size={17} />{L('Installer l’appli')}</button>}
    <Dialog open={help} onOpenChange={setHelp}>
      <DialogContent>
        <DialogHeader><DialogTitle>{L('Installer l’appli')}</DialogTitle><DialogDescription>{L('Ajoute SANKOFA ONE à ton écran d’accueil, sans passer par une boutique.')}</DialogDescription></DialogHeader>
        {state === 'ios'
          ? <ol className="c5-install-steps"><li>{L('Ouvre cette page dans Safari.')}</li><li>{L('Touche « Partager » (le carré avec une flèche).')}</li><li>{L('Choisis « Sur l’écran d’accueil », puis « Ajouter ».')}</li></ol>
          : <ol className="c5-install-steps"><li>{L('Ouvre le menu de ton navigateur (⋮ ou ☰).')}</li><li>{L('Choisis « Installer l’appli » ou « Ajouter à l’écran d’accueil ».')}</li></ol>}
        <Button type="button" onClick={() => { setHelp(false); onDone?.(); }}>{L('J’ai compris')}</Button>
      </DialogContent>
    </Dialog>
  </>;
}
