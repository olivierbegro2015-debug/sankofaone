import { useEffect, useState, type ReactNode } from 'react';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { reportLoadError } from './loadError';
import { userErrorText } from './userError';
import { cardNumberError, YOUTH_CARD_PORTAL, YOUTH_IMAGE_MAX_BYTES, YOUTH_IMAGE_MIMES, YOUTH_STATUS_LABEL, type YouthStatus } from './youthCard';
import { readFileBase64 } from './fileBase64';
import './lotBTerms';

type ClientInfo = { available: boolean; status: YouthStatus; cardLast4: string | null; requestedAt: string | null; verifiedAt: string | null; validUntil: string | null; note: string | null; canAskAgain: boolean; offer: { pct: number }; discountsActive: boolean; autoVerified?: boolean; history: { at: string; status: string; label: string }[] };
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** Client side (Paramètres, Côte d'Ivoire): ask for a check, see the status and the advantages. */
export function ClientYouthCard({ emptyNote = null, onStatus }: { emptyNote?: ReactNode; onStatus?: (status: YouthStatus | null) => void } = {}) {
  const [info, setInfo] = useState<ClientInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [card, setCard] = useState('');
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const load = () => { setFailed(false); request<ClientInfo>('/v2/youth-card', { fresh: true }).then(setInfo).catch(e => { reportLoadError(e); setFailed(true); }); };
  useEffect(load, []);
  useEffect(() => { if (info) onStatus?.(info.available ? info.status : null); }, [info]); // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return <section className="aux-panel aux-padded one-settings-card"><h3>{L('Carte Jeune')}</h3><p role="alert">{L('Ton statut Carte Jeune n’a pas pu être chargé.')}</p><Button variant="outline" onClick={load}>{L('Réessayer')}</Button></section>;
  if (!info) return null;
  if (!info.available) return <>{emptyNote}</>;
  const send = async () => {
    const err = cardNumberError(card);
    if (err) { setMsg(L(err)); return; }
    if (!photo) { setMsg(L('Ajoute une photo de ta Carte Jeunes.')); return; }
    if (!(YOUTH_IMAGE_MIMES as readonly string[]).includes(photo.type)) { setMsg(L('Choisis une photo (image).')); return; }
    if (photo.size > YOUTH_IMAGE_MAX_BYTES) { setMsg(L('Photo trop lourde. Reprends-la de plus près.')); return; }
    setBusy(true); setMsg('');
    try {
      const contentBase64 = await readFileBase64(photo, L('Impossible d’ouvrir ce fichier.'));
      const next = await request<ClientInfo>('/v2/youth-card', { method: 'POST', body: JSON.stringify({ cardNumber: card, consent, mimeType: photo.type, contentBase64 }) });
      setInfo(next); setCard(''); setPhoto(null);
      setMsg(L(next.status === 'verified' ? 'Carte reconnue : ton avantage Carte Jeunes est ouvert. L’équipe la revérifiera.' : 'Demande envoyée. La lecture automatique n’a pas pu se faire : un opérateur Carte Jeunes va vérifier ta carte.'));
    }
    catch (e) { setMsg(userErrorText(e, L('Envoi impossible.'))); }
    finally { setBusy(false); }
  };
  const o = info.offer;
  return <section className="aux-panel aux-padded one-settings-card" aria-labelledby="yc-title">
    <h3 id="yc-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><BadgeCheck size={18} /> {L('Carte Jeune : tes avantages entrepreneur')}</h3>
    <p>{L('Avec ta Carte Jeunes CIV vérifiée')} : −{o.pct} % {L('sur la création de ton entreprise, les abonnements et la modification d’entreprise, à chaque paiement, tant que ta carte est valable.')} {L('Les frais officiels ne changent pas.')}</p>
    {!info.discountsActive && <p><small>{L('Les remises ne sont pas encore ouvertes : tu peux déjà faire vérifier ta carte.')}</small></p>}
    <p><strong>{L('Statut')} : {L(YOUTH_STATUS_LABEL[info.status])}</strong>{info.cardLast4 ? ` · ${L('carte')} …${info.cardLast4}` : ''}{info.verifiedAt ? ` · ${L('vérifiée le')} ${day(info.verifiedAt)}` : ''}{info.validUntil ? ` · ${L('valable jusqu’au')} ${day(info.validUntil)}` : ''}</p>
    {info.note && <p>{info.note}</p>}
    {info.status === 'pending' && <p>{L('Ta photo est enregistrée. Un opérateur Carte Jeunes vérifie ta carte : il peut te demander la carte physique ou son QR code officiel.')}</p>}
    {info.status === 'verified' && info.autoVerified && <p><small>{L('Carte acceptée par lecture automatique. L’équipe la revérifie : en cas d’erreur, l’avantage est retiré.')}</small></p>}
    {info.canAskAgain && info.status !== 'pending' && info.status !== 'verified' && <div className="pv-form">
      <label>{L('Numéro de ta Carte Jeune')}<input value={card} maxLength={30} autoComplete="off" onChange={e => setCard(e.target.value)} /></label>
      <label>{L('Photo de ta Carte Jeunes, côté numéro (JPEG ou PNG, 3 Mo maximum)')}<input type="file" accept={YOUTH_IMAGE_MIMES.join(',')} onChange={e => setPhoto(e.target.files?.[0] ?? null)} /></label>
      <p><small>{L('Pose la carte à plat, sans reflet, les quatre coins visibles. Le numéro doit se lire : il est comparé à celui que tu écris.')}</small></p>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> <span>{L('J’accepte que ma carte soit lue automatiquement et vérifiée par un opérateur Carte Jeunes habilité. SANKOFA ONE garde la photo de la carte et les 4 derniers caractères du numéro.')}</span></label>
      <Button type="button" disabled={busy || !consent || !card.trim() || !photo} onClick={() => void send()}>{busy ? L('Envoi…') : L('J’ai une Carte Jeune')}</Button>
    </div>}
    <p><a href={YOUTH_CARD_PORTAL} target="_blank" rel="noopener noreferrer">{L('Découvrir le programme Carte Jeunes CIV')} <ExternalLink size={12} aria-hidden /></a></p>
    {info.history.length > 0 && <details><summary>{L('Historique')}</summary><ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{info.history.map((h, i) => <li key={i}>{day(h.at)} — {L(h.label)}</li>)}</ul></details>}
    {msg && <p role="status">{msg}</p>}
  </section>;
}

type Item = { id: string; name: string; status: YouthStatus; cardLast4: string; requestedAt: string; attempts: number; verifiedAt: string | null; verifiedBy: string | null; verificationRef: string | null; validUntil: string | null; note: string | null; revision: number; hasImage?: boolean; autoVerified?: boolean; recheck?: 'PENDING' | 'DONE' | null; recheckedBy?: string | null };
type Queue = { operator: string; pending: Item[]; toRecheck?: Item[]; decided: Item[] };

/** Photo sent by the holder, opened on request only and never kept in the page after closing. */
function CardPhoto({ id }: { id: string }) {
  const [src, setSrc] = useState('');
  const [err, setErr] = useState('');
  const open = async () => { setErr(''); try { const r = await request<{ mimeType: string; contentBase64: string }>(`/v2/partner/youth-card/${id}/image`, { fresh: true }); setSrc(`data:${r.mimeType};base64,${r.contentBase64}`); } catch (e) { setErr(userErrorText(e, L('La photo n’a pas pu être ouverte. Réessaie.'))); } };
  return <div style={{ margin: '6px 0' }}>{src ? <><img src={src} alt={L('Photo de la Carte Jeunes envoyée')} style={{ display: 'block', maxWidth: '100%', maxHeight: 360, borderRadius: 8 }} /><button type="button" className="c5-btn small secondary" onClick={() => setSrc('')}>{L('Fermer la photo')}</button></> : <button type="button" className="c5-btn small secondary" onClick={() => void open()}>{L('Voir la photo de la carte')}</button>}{err && <p role="alert" className="pv-error">{err}</p>}</div>;
}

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
    <p>{L('Une carte dont le numéro écrit est identique au numéro lu sur la photo est acceptée automatiquement : revérifie-la ici. Les autres demandes attendent ton contrôle dans Business Pro.')}</p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {(data.toRecheck ?? []).length > 0 && <><h4>{L('Acceptées automatiquement, à revérifier')} · {(data.toRecheck ?? []).length}</h4>{(data.toRecheck ?? []).map(it => <RecheckCard key={it.id} it={it} onDone={load} onDecide={b => void decide(it, b)} onError={setError} />)}</>}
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
    {it.hasImage && <CardPhoto id={it.id} />}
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

function RecheckCard({ it, onDone, onDecide, onError }: { it: Item; onDone: () => unknown; onDecide: (b: object) => void; onError: (m: string) => void }) {
  const [note, setNote] = useState('');
  const confirm = async () => { try { await request(`/v2/partner/youth-card/${it.id}/recheck`, { method: 'POST', body: JSON.stringify({ revision: it.revision }) }); await onDone(); } catch (e) { onError(userErrorText(e, L('Enregistrement impossible.'))); } };
  return <div className="one-panel" style={{ padding: 12, margin: '8px 0' }}>
    <strong>{it.name}</strong> · {L('carte')} …{it.cardLast4} · {L('acceptée le')} {day(it.verifiedAt)}{it.validUntil ? ` · ${L('valable jusqu’au')} ${day(it.validUntil)}` : ''}
    {it.hasImage && <CardPhoto id={it.id} />}
    <div className="pv-form">
      <button type="button" className="c5-btn small" onClick={() => void confirm()}>{L('Carte revérifiée : garder l’avantage')}</button>
      <label>{L('Raison')}<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder={L('Carte non trouvée, expirée, autre titulaire…')} /></label>
      <button type="button" className="c5-btn small secondary" disabled={note.trim().length < 3} onClick={() => onDecide({ to: 'revoked', note })}>{L('Retirer l’éligibilité')}</button>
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
