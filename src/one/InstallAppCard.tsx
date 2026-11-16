import { Download, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import { useInstallApp } from './installApp';
import './omniLot1Terms';

/** Settings › Hors connexion: install Sankofa One as an app, without any store. */
export function InstallAppCard() {
  const { state, install } = useInstallApp();
  const [msg, setMsg] = useState('');
  if (!state) return null;
  return <div className="aux-panel aux-padded" style={{ marginBottom: 14 }}>
    <div className="aux-section-title"><Smartphone size={20} /><h3>{L('Installer l’appli')}</h3></div>
    {state === 'installed' && <p className="aux-body-copy">{L('Sankofa One est déjà installée sur cet appareil.')}</p>}
    {state === 'prompt' && <>
      <p className="aux-body-copy">{L('Ajoute Sankofa One à ton écran d’accueil, sans passer par une boutique.')}</p>
      <Button type="button" onClick={() => { void install().then(ok => setMsg(ok ? L('C’est installé.') : L('Installation annulée.'))); }}><Download size={16} />{L('Installer l’appli')}</Button>
    </>}
    {state === 'ios' && <p className="aux-body-copy">{L('Sur iPhone : touche « Partager », puis « Sur l’écran d’accueil ».')}</p>}
    {state === 'manual' && <p className="aux-body-copy">{L('Dans le menu de ton navigateur, choisis « Installer l’appli » ou « Ajouter à l’écran d’accueil ».')}</p>}
    {msg && <p className="aux-small-copy" role="status">{msg}</p>}
    <p className="aux-small-copy">{L('Hors connexion, tu retrouves tes brouillons enregistrés. Les paiements, signatures et dépôts demandent toujours une connexion.')}</p>
  </div>;
}
