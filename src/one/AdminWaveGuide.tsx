// Back-office: guided, secret-free setup of Wave Business. Shows only "set / missing", never a value.
import { useCallback, useEffect, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import { waveSetupStatus } from './supervision.functions';

const WEBHOOK_URL = 'https://www.sankofaone.com/api/public/wave-webhook';

export function AdminWaveGuide() {
  const [st, setSt] = useState<{ apiKey: boolean; webhookSecret: boolean } | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const load = useCallback(() => { setError(''); void waveSetupStatus().then(setSt).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  useEffect(load, [load]);
  const badge = (ok?: boolean) => <strong className={ok ? 'text-green-700' : 'text-amber-700'}>{st ? (ok ? L('Enregistré') : L('Manquant')) : '…'}</strong>;
  async function copyUrl() { try { await navigator.clipboard.writeText(WEBHOOK_URL); setCopied(true); } catch { setError(L('Copie impossible : autorise le presse-papiers puis réessaie.')); } }

  return <section className="c5-panel" aria-labelledby="wave-guide-title">
    <h2 id="wave-guide-title" className="c5-panel-title">{L('Configurer Wave Business')}</h2>
    {error && <p className="c5-note warn" role="alert">{error}</p>}
    <ol className="grid gap-3 list-decimal pl-5">
      <li>{L('Dans le portail Wave Business, ouvre « Développeurs » › « Clés API » et crée une clé avec l’accès « Checkout ». Ne la colle jamais dans une conversation, un e-mail ou une capture.')}</li>
      <li>{L('Dans les secrets du projet (Paramètres du projet › Secrets), ajoute WAVE_API_KEY et colle la clé. Elle reste chiffrée et n’est jamais affichée ici.')} — WAVE_API_KEY : {badge(st?.apiKey)}</li>
      <li>{L('Dans Wave, ouvre « Développeurs » › « Webhooks », ajoute cette adresse, choisis « Signing secret » (ou « Shared secret », les deux sont acceptés) et coche les événements checkout.session.completed et checkout.session.payment_failed :')}
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center"><code className="min-w-0 break-all">{WEBHOOK_URL}</code><Button type="button" size="sm" variant="outline" onClick={() => void copyUrl()}>{copied ? <Check size={14} /> : <Copy size={14} />} {L('Copier')}</Button></div></li>
      <li>{L('Wave affiche alors le secret de signature (il commence par « wave_ »). Ajoute-le dans les secrets du projet sous le nom WAVE_WEBHOOK_SECRET.')} — WAVE_WEBHOOK_SECRET : {badge(st?.webhookSecret)}</li>
      <li>{L('Fais un paiement d’essai administrateur, vérifie qu’il passe à « payé », puis ouvre l’interrupteur « Paiements Wave Business ».')}</li>
    </ol>
    <div className="c5-actions"><Button type="button" variant="outline" onClick={load}>{L('Revérifier')}</Button></div>
  </section>;
}
