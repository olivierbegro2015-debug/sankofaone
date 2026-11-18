import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { useServerFn } from '@tanstack/react-start';
import { Gift, Copy, QrCode, Download, Share2 } from 'lucide-react';
import { claimReferral, myReferral } from './referrals.functions';
import { historyLabel } from './referrals';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import './uxLotFTerms';
import './referralLot3Terms';

const KEY = 'sankofa-parrain';

/** Remember a ?parrain=CODE link until the visitor is signed in. */
export function rememberReferralFromUrl() {
  if (typeof window === 'undefined') return;
  const code = new URLSearchParams(window.location.search).get('parrain');
  if (code) localStorage.setItem(KEY, code.slice(0, 20));
}

const day = (iso: string) => { try { return new Date(iso).toLocaleDateString(); } catch { return iso.slice(0, 10); } };

/** Referral box in account settings: own link + QR code, WhatsApp sharing, history, and entering a referrer's code. */
export function ReferralCard() {
  const get = useServerFn(myReferral), claim = useServerFn(claimReferral);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof myReferral>> | null>(null);
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('');
  const [qr, setQr] = useState('');
  const load = () => get().then(setInfo).catch(e => { reportLoadError(e); setInfo(null); });
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved) { localStorage.removeItem(KEY); claim({ data: { code: saved } }).then(r => { setMsg(r.ok ? L('Parrainage enregistré : 10 % de remise sur ton premier paiement.') : L(r.message)); load(); }); }
    else void load();
  }, []);
  if (!info) return null;
  const canRefer = info.role !== 'DESK' && Boolean(info.code);
  const link = `${window.location.origin}/?parrain=${info.code}&mode=signup`;
  const shareText = `${L('Crée ton entreprise avec Sankofa One :')} ${link}`;
  const submit = async () => { try { const r = await claim({ data: { code } }); setMsg(r.ok ? L('Parrainage enregistré : 10 % de remise sur ton premier paiement.') : L(r.message)); if (r.ok) void load(); } catch { setMsg(L('Enregistrement impossible. Réessaie.')); } };
  const showQr = async () => {
    try { const QRCode = (await import('qrcode')).default; setQr(await QRCode.toDataURL(link, { margin: 2, width: 480, errorCorrectionLevel: 'M' })); }
    catch { setMsg(L('Le QR code n’a pas pu être créé. Réessaie.')); }
  };
  const share = async () => {
    // Native share sheet when the phone offers one (WhatsApp included), otherwise WhatsApp directly.
    if (typeof navigator.share === 'function') { try { await navigator.share({ text: shareText }); return; } catch { /* closed or refused: fall back */ } }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };
  return <section className="aux-panel aux-padded one-settings-card">
    <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Gift size={18} /> {L('Parrainage')}</h3>
    {info.role === 'DESK' ? <p>{L('Les agents des guichets ne parrainent pas.')}</p> : <>
      <p>{info.role === 'PARTNER'
        ? L('Le client que tu amènes obtient 10 % de remise sur son premier paiement. Tu touches ta commission de partenaire sur ses paiements.')
        : L('Invite un entrepreneur : il obtient 10 % de remise sur son premier paiement, et tu reçois 1 mois d’abonnement offert dès qu’il a payé.')}</p>
      {canRefer && <>
        <p><strong>{L('Ton code')} : {info.code}</strong></p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input readOnly aria-label={L('Ton lien de parrainage')} value={link} style={{ flex: 1, minWidth: 0, width: '100%' }} onFocus={e => e.currentTarget.select()} />
          <Button type="button" variant="outline" onClick={() => { void navigator.clipboard.writeText(link).then(() => setMsg(L('Lien copié.'))).catch(() => setMsg(L('Sélectionne et copie le lien.'))); }}><Copy size={14} /> {L('Copier le lien')}</Button>
          <Button type="button" onClick={() => void share()}><Share2 size={14} /> {L('Partager sur WhatsApp')}</Button>
          <Button type="button" variant="outline" onClick={() => void showQr()} aria-expanded={Boolean(qr)}><QrCode size={14} /> {L('Mon QR code')}</Button>
        </div>
        {qr && <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
          <img src={qr} alt={L('QR code de ton lien de parrainage')} width={160} height={160} />
          <a href={qr} download={`QR-parrainage-${info.code}.png`}><Download size={14} /> {L('Télécharger le QR code')}</a>
        </div>}
      </>}
      <p>{info.role === 'PARTNER'
        ? `${info.invited} ${L('client(s) amené(s)')} · ${info.paidClients} ${L('client(s) ayant payé')}`
        : `${info.invited} ${L('filleul(s)')} · ${info.rewarded} ${L('mois offert(s)')}`}{info.discountPending ? ` · ${L('Ta remise de 10 % est prête pour ton premier paiement.')}` : ''}</p>
      {info.history.length > 0 && <details>
        <summary>{L('Historique de mes parrainages')}</summary>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
          {info.history.map((h, i) => <li key={i}>{day(h.createdAt)} — {L(historyLabel(h))}{h.rewardedAt ? ` (${day(h.rewardedAt)})` : ''}</li>)}
        </ul>
      </details>}
    </>}
    {!info.discountPending && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input aria-label={L('Code de ton parrain')} placeholder={L('Code de ton parrain')} value={code} onChange={e => setCode(e.target.value)} maxLength={12} /><Button type="button" onClick={submit} disabled={!code.trim()}>{L('Valider')}</Button></div>}
    {msg && <p role="status">{msg}</p>}
  </section>;
}
