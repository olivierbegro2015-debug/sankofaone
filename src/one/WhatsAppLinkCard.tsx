import './lotBTerms';
// Client settings: link this account to a WhatsApp number (one-time code sent from the phone) so Djeli can answer there.
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { MessageCircle } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { whatsappChannelStatus, whatsappCreateLinkCode, whatsappLinkStatus, whatsappUnlink } from './whatsapp.functions';
import { Button } from '@/components/ui/button';
import { WhatsAppDrafts } from './WhatsAppDrafts';
import { WhatsAppPinCard } from './WhatsAppPinCard';

type Status = { linked: boolean; number: string; linkedAt: string | null; operational: boolean };

export function WhatsAppLinkCard() {
  const status = useServerFn(whatsappLinkStatus);
  const channel = useServerFn(whatsappChannelStatus);
  const create = useServerFn(whatsappCreateLinkCode);
  const unlink = useServerFn(whatsappUnlink);
  const [s, setS] = useState<Status | null>(null);
  const [wa, setWa] = useState('');
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => status().then(r => { setS(r); setError(''); if (r.linked) setCode(null); }).catch(() => setError(L('Lecture impossible. Réessaie.')));
  useEffect(() => { void refresh(); channel().then(c => setWa(c.operational ? c.number : '')).catch(() => setWa('')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const getCode = async () => {
    setBusy(true); setError('');
    const r = await create().catch(() => ({ ok: false as const, message: 'Code indisponible pour le moment.' }));
    if (r.ok) setCode({ code: r.code, expiresAt: r.expiresAt }); else setError(L(r.message));
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    const r = await unlink().catch(() => ({ ok: false }));
    if (!r.ok) setError(L('Enregistrement impossible. Réessaie.')); else await refresh();
    setBusy(false);
  };
  // Cahier UX ASS-03 : un code dépassé n'est plus montré comme utilisable.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { if (!code) return; setNowMs(Date.now()); const t = setInterval(() => setNowMs(Date.now()), 10_000); return () => clearInterval(t); }, [code]);
  const expired = Boolean(code && Date.parse(code.expiresAt) <= nowMs);
  const message = code ? `LIER ${code.code}` : '';
  return <><div className="aux-panel aux-padded" id="whatsapp-link">
    <div className="aux-section-title"><MessageCircle size={20} /><h3>{L('WhatsApp')}</h3></div>
    <p className="aux-small-copy">{L('Relie ton numéro pour préparer tes démarches sans IA. Djeli reste disponible à ta demande.')}</p>
    {error && <p role="alert" className="one-error">{error} <button type="button" onClick={() => void refresh()}>{L('Réessayer')}</button></p>}
    {!s && !error && <p role="status" className="aux-small-copy">{L('Chargement…')}</p>}
    {s?.linked && <><p className="aux-body-copy"><strong>{L('Numéro relié')} : {s.number}</strong>{s.linkedAt && <> · {new Date(s.linkedAt).toLocaleDateString(appLocale())}</>}</p><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void remove()}>{L('Délier ce numéro')}</Button></>}
    {s && !s.linked && !code && <Button type="button" disabled={busy} onClick={() => void getCode()}>{busy ? L('Chargement…') : L('Obtenir mon code')}</Button>}
    {s && !s.linked && code && expired && <div className="aux-body-copy" role="status"><p>{L('Ce code a expiré. Ton numéro n’est pas relié.')}</p><div className="c5-actions"><Button type="button" disabled={busy} onClick={() => void getCode()}>{L('Obtenir un nouveau code')}</Button><Button type="button" variant="outline" onClick={() => void refresh()}>{L('Vérifier si mon numéro est relié')}</Button></div></div>}
    {s && !s.linked && code && !expired && <div className="aux-body-copy">
      <p>{L('Depuis ton téléphone, envoie ce message au numéro SANKOFA ONE :')}</p>
      <p style={{ fontSize: '1.4rem', letterSpacing: '0.12em' }}><strong><code>{message}</code></strong></p>
      <p className="aux-small-copy">{L('Valable jusqu’à')} {new Date(code.expiresAt).toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' })}. {L('Une seule utilisation.')}</p>
      <div className="c5-actions">
        {wa && <Button asChild><a href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{L('Ouvrir WhatsApp')}</a></Button>}
        <Button type="button" variant="outline" onClick={() => void refresh()}>{L('J’ai envoyé le code')}</Button>
      </div>
    </div>}
  </div>{s?.linked && <WhatsAppPinCard />}<WhatsAppDrafts /></>;
}
