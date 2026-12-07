import { useEffect, useState } from 'react';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { reportLoadError } from './loadError';
import { userErrorText } from './userError';
import { cardNumberError, YOUTH_CARD_PORTAL, YOUTH_STATUS_LABEL, type YouthStatus } from './youthCard';

type ClientInfo = { available: boolean; status: YouthStatus; cardLast4: string | null; requestedAt: string | null; verifiedAt: string | null; validUntil: string | null; note: string | null; canAskAgain: boolean; offer: { formalisationPct: number; subscriptionPct: number; subscriptionMonths: number }; discountsActive: boolean; history: { at: string; status: string; label: string }[] };
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** Client side (Paramètres, Côte d'Ivoire): ask for a check, see the status and the advantages. */
export function ClientYouthCard() {
  const [info, setInfo] = useState<ClientInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [card, setCard] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const load = () => { setFailed(false); request<ClientInfo>('/v2/youth-card', { fresh: true }).then(setInfo).catch(e => { reportLoadError(e); setFailed(true); }); };
  useEffect(load, []);
  if (failed) return <section className="aux-panel aux-padded one-settings-card"><h3>{L('Carte Jeune')}</h3><p role="alert">{L('Ton statut Carte Jeune n’a pas pu être chargé.')}</p><Button variant="outline" onClick={load}>{L('Réessayer')}</Button></section>;
  if (!info || !info.available) return null;
  const send = async () => {
    const err = cardNumberError(card);
    if (err) { setMsg(L(err)); return; }
    setBusy(true); setMsg('');
    try { setInfo(await request<ClientInfo>('/v2/youth-card', { method: 'POST', body: JSON.stringify({ cardNumber: card, consent }) })); setCard(''); setMsg(L('Demande envoyée. Un opérateur Carte Jeunes va vérifier ta carte.')); }
    catch (e) { setMsg(userErrorText(e, L('Envoi impossible.'))); }
    finally { setBusy(false); }
  };
  const o = info.offer;
  return <section className="aux-panel aux-padded one-settings-card" aria-labelledby="yc-title">
    <h3 id="yc-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><BadgeCheck size={18} /> {L('Carte Jeune : tes avantages entrepreneur')}</h3>
    <p>{L('Avec ta Carte Jeunes CIV vérifiée')} : {L('formalisation')} −{o.formalisationPct} % {L('une fois')}, {L('abonnement TPE ou PME')} −{o.subscriptionPct} % {L('pendant')} {o.subscriptionMonths} {L('mois')}. {L('Les frais officiels ne changent pas.')}</p>
    {!info.discountsActive && <p><small>{L('Les remises ne sont pas encore ouvertes : tu peux déjà faire vérifier ta carte.')}</small></p>}
    <p><strong>{L('Statut')} : {L(YOUTH_STATUS_LABEL[info.status])}</strong>{info.cardLast4 ? ` · ${L('carte')} …${info.cardLast4}` : ''}{info.verifiedAt ? ` · ${L('vérifiée le')} ${day(info.verifiedAt)}` : ''}{info.validUntil ? ` · ${L('valable jusqu’au')} ${day(info.validUntil)}` : ''}</p>
    {info.note && <p>{info.note}</p>}
    {info.status === 'pending' && <p>{L('Présente ta carte physique ou son QR code officiel à l’opérateur Carte Jeunes quand il te contacte. Une photo ou un numéro seul ne suffit pas.')}</p>}
    {info.canAskAgain && info.status !== 'pending' && info.status !== 'verified' && <div className="pv-form">
      <label>{L('Numéro de ta Carte Jeune')}<input value={card} maxLength={30} autoComplete="off" onChange={e => setCard(e.target.value)} /></label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{L('J’accepte qu’un opérateur Carte Jeunes habilité vérifie ma carte. SANKOFA ONE garde seulement les 4 derniers caractères.')}</span></label>
      <Button type="button" disabled={busy || !consent || !card.trim()} onClick={() => void send()}>{busy ? L('Envoi…') : L('J’ai une Carte Jeune')}</Button>
    </div>}
    <p><a href={YOUTH_CARD_PORTAL} target="_blank" rel="noopener noreferrer">{L('Découvrir le programme Carte Jeunes CIV')} <ExternalLink size={12} aria-hidden /></a></p>
    {info.history.length > 0 && <details><summary>{L('Historique')}</summary><ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{info.history.map((h, i) => <li key={i}>{day(h.at)} — {L(h.label)}</li>)}</ul></details>}
    {msg && <p role="status">{msg}</p>}
  </section>;
}

type Item = { id: string; name: string; status: YouthStatus; cardLast4: string; requestedAt: string; attempts: number; verifiedAt: string | null; verifiedBy: string | null; verificationRef: string | null; validUntil: string | null; note: string | null; revision: number };
type Queue = { operator: string; pending: Item[]; decided: Item[] };

/** Partner side: the Carte Jeunes operator records the outcome of each Business Pro check. */
export function PartnerYouthCard() {
  const [data, setData] = useState<Queue | null>(null);
  const [error, setError] = useState('');
  const load = () => request<Queue>('/v2/partner/youth-card', { fresh: true }).then(setData).catch(e => setError(userErrorText(e, L('La liste n’a pas pu être chargée.'))));
  useEffect(() => { void load(); }, []);
  const decide = async (it: Item, body: object) => {
    setError('');
    try { await request(`/v2/partner/youth-card/${it.id}`, { method: 'POST', body: JSON.stringify({ ...body, revision: it.revision }) }); await load(); }
    catch (e) { setError(userErrorText(e, L('Enregistrement impossible.'))); }
  };
  if (!data) return error ? <p role="alert" className="pv-error">{error}</p> : null;
  return <section className="one-panel pv-box" aria-label={L('Vérifications Carte Jeunes')}>
    <h3><BadgeCheck size={22} /> {L('Vérifications Carte Jeunes CIV')}</h3>
    <p>{L('Contrôle chaque carte dans Business Pro (carte physique ou QR code officiel), puis enregistre le résultat ici. Une photo, une capture ou un numéro seul ne valent jamais vérification.')}</p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    <h4>{L('À vérifier')} · {data.pending.length}</h4>
    {data.pending.length ? data.pending.map(it => <PendingCard key={it.id} it={it} onDecide={b => void decide(it, b)} />) : <p className="pv-note">{L('Aucune demande en attente.')}</p>}
    {data.decided.length > 0 && <details><summary>{L('Déjà traitées')} · {data.decided.length}</summary>{data.decided.map(it => <DecidedCard key={it.id} it={it} onDecide={b => void decide(it, b)} />)}</details>}
  </section>;
}

const today = () => new Date().toISOString().slice(0, 10);
function PendingCard({ it, onDecide }: { it: Item; onDecide: (b: object) => void }) {
  const [ref, setRef] = useState('');
  const [until, setUntil] = useState('');
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');
  return <div className="one-panel" style={{ padding: 12, margin: '8px 0' }}>
    <strong>{it.name}</strong> · {L('carte')} …{it.cardLast4} · {L('demandée le')} {day(it.requestedAt)}{it.attempts > 1 ? ` · ${it.attempts}e ${L('demande')}` : ''}
    <div className="pv-form">
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> <span>{L('J’ai contrôlé cette carte dans Business Pro et elle est valide.')}</span></label>
      <label>{L('Référence de ton contrôle')}<input maxLength={80} value={ref} onChange={e => setRef(e.target.value)} /></label>
      <label>{L('Fin de validité (si connue)')}<input type="date" min={today()} value={until} onChange={e => setUntil(e.target.value)} /></label>
      <button type="button" className="c5-btn small" disabled={!checked || ref.trim().length < 3} onClick={() => onDecide({ to: 'verified', verificationRef: ref, validUntil: until, checkedInBusinessPro: true })}>{L('Valider la carte')}</button>
      <label>{L('Raison du refus')}<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={L('Carte non trouvée, expirée, autre titulaire…')} /></label>
      <button type="button" className="c5-btn small secondary" disabled={note.trim().length < 3} onClick={() => onDecide({ to: 'rejected', note })}>{L('Refuser')}</button>
    </div>
  </div>;
}

function DecidedCard({ it, onDecide }: { it: Item; onDecide: (b: object) => void }) {
  const [note, setNote] = useState('');
  return <div className="one-panel" style={{ padding: 12, margin: '8px 0' }}>
    <strong>{it.name}</strong> · …{it.cardLast4} — <em>{L(YOUTH_STATUS_LABEL[it.status])}</em>
    {it.verifiedBy && <p style={{ margin: '4px 0' }}><small>{L('Contrôlée par')} {it.verifiedBy} · {day(it.verifiedAt)} · {L('réf.')} {it.verificationRef}{it.validUntil ? ` · ${L('valable jusqu’au')} ${day(it.validUntil)}` : ''}</small></p>}
    {it.note && <p style={{ margin: '4px 0' }}><small>{it.note}</small></p>}
    {(it.status === 'verified' || it.status === 'suspended') && <div className="pv-form">
      <label>{L('Raison')}<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {it.status === 'verified' && <button type="button" className="c5-btn small secondary" disabled={note.trim().length < 3} onClick={() => onDecide({ to: 'suspended', note })}>{L('Suspendre')}</button>}
        {it.status === 'suspended' && <button type="button" className="c5-btn small" onClick={() => onDecide({ to: 'verified', verificationRef: it.verificationRef ?? '', checkedInBusinessPro: true })}>{L('Rétablir')}</button>}
        <button type="button" className="c5-btn small secondary" disabled={note.trim().length < 3} onClick={() => onDecide({ to: 'revoked', note })}>{L('Retirer l’éligibilité')}</button>
      </div>
    </div>}
  </div>;
}
