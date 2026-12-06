// Personal WhatsApp secret code: lets a linked account finish a signature or an FNE transmission in WhatsApp.
import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { pinError } from './whatsappPin';

export function WhatsAppPinCard() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { request<{ configured: boolean }>('/v2/whatsapp-pin').then(r => setConfigured(r.configured)).catch(() => setConfigured(false)); }, []);
  const save = async () => {
    const err = pinError(pin) ?? (pin !== again ? 'Les deux codes ne sont pas identiques.' : null);
    if (err) { setMsg(L(err)); return; }
    setBusy(true); setMsg('');
    try { await request('/v2/whatsapp-pin', { method: 'POST', body: JSON.stringify({ pin }) }); setConfigured(true); setPin(''); setAgain(''); setMsg(L('Code secret enregistré.')); }
    catch (e) { setMsg(e instanceof Error ? e.message : L('Enregistrement impossible. Réessaie.')); }
    setBusy(false);
  };
  return <div className="aux-panel aux-padded" id="whatsapp-pin">
    <div className="aux-section-title"><KeyRound size={20} /><h3>{L('Code secret WhatsApp')}</h3></div>
    <p className="aux-small-copy">{L('6 chiffres pour signer ou transmettre une facture FNE directement dans WhatsApp. Ne le donne à personne.')}</p>
    {configured !== null && <p className="aux-body-copy"><strong>{configured ? L('Code secret actif') : L('Aucun code secret')}</strong></p>}
    <div className="grid gap-2 max-w-xs">
      <label className="grid gap-1">{configured ? L('Nouveau code (6 chiffres)') : L('Code (6 chiffres)')}<input className="c5-input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="grid gap-1">{L('Répète le code')}<input className="c5-input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={again} onChange={e => setAgain(e.target.value.replace(/\D/g, ''))} /></label>
      <Button type="button" disabled={busy || pin.length !== 6} onClick={() => void save()}>{busy ? L('Chargement…') : configured ? L('Changer mon code') : L('Choisir mon code')}</Button>
    </div>
    {msg && <p role="status" className="aux-small-copy">{msg}</p>}
  </div>;
}
