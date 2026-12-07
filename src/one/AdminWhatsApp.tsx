// Back-office → WhatsApp Business: real Meta connection test and checklist of what remains to do. No secret is ever shown.
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Copy, MessageCircle, RefreshCw, Send, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';
import { whatsappAdminDiagnostics, whatsappAdminTestSend } from './whatsapp.functions';
import { insideServiceWindow, type WaCheckState } from './whatsappReadiness';

type Diag = Awaited<ReturnType<typeof whatsappAdminDiagnostics>>;
const ICON: Record<WaCheckState, typeof CheckCircle2> = { ok: CheckCircle2, missing: XCircle, error: AlertTriangle, waiting: Clock };
const STATE_LABEL: Record<WaCheckState, string> = { ok: 'Fait', missing: 'À faire', error: 'À corriger', waiting: 'En attente' };

export function AdminWhatsApp() {
  const [diag, setDiag] = useState<Diag | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const run = useCallback(async () => {
    setBusy(true); setError('');
    try { setDiag(await whatsappAdminDiagnostics()); } catch (e) { setError(e instanceof Error ? e.message : L('Test impossible pour le moment.')); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void run(); }, [run]);
  const send = async () => {
    setSendMsg(L('Envoi…'));
    try { const r = await whatsappAdminTestSend(); setSendMsg(L(r.message)); } catch (e) { setSendMsg(e instanceof Error ? e.message : L('Envoi impossible.')); }
  };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } };
  const done = diag?.checks.filter(c => c.state === 'ok').length ?? 0;
  return <div className="c5-supervision">
    <section className="c5-panel">
      <div className="aux-section-title"><MessageCircle size={20} /><h3>{L('WhatsApp Business · état réel')}</h3></div>
      {error ? <p className="one-error" role="alert">{error}</p> : !diag ? <p className="c5-note">{L('Test en cours…')}</p> : <>
        <p><span className={`c5-badge ${diag.connected ? '' : 'warm'}`}>{diag.connected ? L('Connecté') : L('Non connecté')}</span> <small className="c5-note">{diag.mode === 'gateway' ? L('Connexion WhatsApp Business (Lovable)') : diag.mode === 'meta' ? L('Clés Meta directes') : L('Aucune connexion')} · {done} / {diag.checks.length} · {L('Vérifié le')} {diag.checkedAt.slice(0, 16).replace('T', ' ')} UTC</small></p>
        <table className="c5-usage"><tbody>{diag.checks.map(c => { const I = ICON[c.state]; return <tr key={c.id}>
          <td><I size={15} className={c.state === 'ok' ? 'ok' : 'warn'} aria-hidden /> {L(c.label)}</td>
          <td><strong>{L(STATE_LABEL[c.state])}</strong> · {L(c.detail)}{c.action && <><br /><small>{L(c.action)}</small></>}</td>
        </tr>; })}</tbody></table>
        {diag.inbox.pending > 0 && <p className="c5-note">{diag.inbox.pending} {L('réception(s) en attente de traitement : nouvel essai automatique.')}</p>}
      </>}
      <div className="c5-actions"><Button type="button" variant="outline" onClick={() => void run()} disabled={busy}><RefreshCw size={16} />{busy ? L('Test en cours…') : L('Relancer le test')}</Button></div>
    </section>
    {diag && diag.mode !== 'gateway' && <section className="c5-panel">
      <div className="aux-section-title"><Copy size={20} /><h3>{L('À coller dans Meta → Webhooks')}</h3></div>
      <p className="c5-note">{L('Adresse de rappel (Callback URL)')}</p>
      <p><code style={{ wordBreak: 'break-all' }}>{diag.webhookUrl}</code> <Button type="button" size="sm" variant="outline" onClick={() => void copy(diag.webhookUrl)}>{copied ? L('Copié') : L('Copier')}</Button></p>
      <p className="c5-note">{L('Jeton de vérification : la même phrase que WHATSAPP_VERIFY_TOKEN. Champ à cocher : messages.')}</p>
    </section>}
    {diag && <section className="c5-panel">
      <div className="aux-section-title"><Send size={20} /><h3>{L('Essai d’envoi')}</h3></div>
      {!diag.ownNumber ? <p className="c5-note">{L('Relie d’abord ton propre numéro dans Paramètres → WhatsApp. Aucun essai n’est envoyé à un client.')}</p> : <>
        <p className="c5-note">{L('Ton numéro')} {diag.ownNumber.masked} · {insideServiceWindow(diag.ownNumber.lastInboundAt) ? L('fenêtre de 24 h ouverte') : L('écris d’abord « bonjour » au numéro SANKOFA ONE')}</p>
        <Button type="button" onClick={() => void send()} disabled={!diag.connected || diag.ownNumber.optedOut || !insideServiceWindow(diag.ownNumber.lastInboundAt)}><Send size={16} />{L('M’envoyer un message test')}</Button>
        {sendMsg && <p className="c5-note" role="status">{sendMsg}</p>}
      </>}
    </section>}
    {diag && diag.templates.length > 0 && <section className="c5-panel">
      <div className="aux-section-title"><CheckCircle2 size={20} /><h3>{L('Modèles Meta')}</h3></div>
      <table className="c5-usage"><tbody>{diag.templates.map(t => <tr key={`${t.name}-${t.language}`}><td>{t.name} · {t.language}</td><td>{t.status}</td></tr>)}</tbody></table>
    </section>}
  </div>;
}
