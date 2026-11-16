import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { useServerFn } from '@tanstack/react-start';
import { Gift, Copy } from 'lucide-react';
import { claimReferral, myReferral } from './referrals.functions';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import './uxLotFTerms';

const KEY = 'sankofa-parrain';

/** Remember a ?parrain=CODE link until the visitor is signed in. */
export function rememberReferralFromUrl() {
  if (typeof window === 'undefined') return;
  const code = new URLSearchParams(window.location.search).get('parrain');
  if (code) localStorage.setItem(KEY, code.slice(0, 20));
}

/** Referral box in account settings: own link, results, and entering a referrer's code. */
export function ReferralCard() {
  const get = useServerFn(myReferral), claim = useServerFn(claimReferral);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof myReferral>> | null>(null);
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('');
  const load = () => get().then(setInfo).catch(e => { reportLoadError(e); setInfo(null); });
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved) { localStorage.removeItem(KEY); claim({ data: { code: saved } }).then(r => { setMsg(r.ok ? L('Parrainage enregistré : 10 % de remise sur ton premier paiement.') : r.message); load(); }); }
    else void load();
  }, []);
  if (!info) return null;
  const link = `${window.location.origin}/?parrain=${info.code}&mode=signup`;
  const submit = async () => { try { const r = await claim({ data: { code } }); setMsg(r.ok ? L('Parrainage enregistré : 10 % de remise sur ton premier paiement.') : r.message); if (r.ok) void load(); } catch { setMsg(L('Enregistrement impossible. Réessaie.')); } };
  return <section className="aux-panel aux-padded one-settings-card">
    <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Gift size={18} /> {L('Parrainage')}</h3>
    <p>{L('Invite un entrepreneur : il obtient 10 % de remise sur son premier paiement, et tu reçois 1 mois d’abonnement offert dès qu’il a payé.')}</p>
    <p><strong>{L('Ton code')} : {info.code}</strong></p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <input readOnly aria-label={L('Ton lien de parrainage')} value={link} style={{ flex: 1, minWidth: 220 }} onFocus={e => e.currentTarget.select()} />
      <Button type="button" variant="outline" onClick={() => { void navigator.clipboard.writeText(link).then(() => setMsg(L('Lien copié.'))).catch(() => setMsg(L('Sélectionne et copie le lien.'))); }}><Copy size={14} /> {L('Copier le lien')}</Button>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${L('Crée ton entreprise avec Sankofa One :')} ${link}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
    </div>
    <p>{info.invited} {L('filleul(s)')} · {info.rewarded} {L('mois offert(s)')}{info.discountPending ? ` · ${L('Ta remise de 10 % est prête pour ton premier paiement.')}` : ''}</p>
    {!info.discountPending && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input aria-label={L('Code de ton parrain')} placeholder={L('Code de ton parrain')} value={code} onChange={e => setCode(e.target.value)} maxLength={12} /><Button type="button" onClick={submit} disabled={!code.trim()}>{L('Valider')}</Button></div>}
    {msg && <p role="status">{msg}</p>}
  </section>;
}
