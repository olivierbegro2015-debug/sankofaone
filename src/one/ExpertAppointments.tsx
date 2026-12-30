import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { CalendarClock, CheckCircle2, LoaderCircle, XCircle } from 'lucide-react';
import { request } from './api';
import { APPOINTMENT_MODES, APPOINTMENT_PROFESSIONS, APPOINTMENT_STATUS, zoneLabel } from './appointments';
import { PROFESSION_LABELS } from './PartnerView';
import { Button } from '@/components/ui/button';
import { PayBookingButton } from './Marketplace';
import { LockKeyhole } from 'lucide-react';
import { fcfa } from './money';

export type Appointment = { id: string; businessName: string | null; businessCity: string | null; profession: string; topic: string; mode: keyof typeof APPOINTMENT_MODES; slots: string[]; status: keyof typeof APPOINTMENT_STATUS; scheduledAt: string | null; fee: number | null; bookingFee: number | null; bookingPaidAt: string | null; partnerNote: string | null };
const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });

/** Côté client : demander et suivre un rendez-vous avec un expert partenaire. */
export function ExpertAppointments({ businessId, isOwner, subscribed = true, onSubscribe, country }: { businessId: string; isOwner: boolean; subscribed?: boolean; onSubscribe?: () => void; country?: string | undefined }) {
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [form, setForm] = useState({ profession: 'avocat', mode: 'visio', topic: '', slots: ['', '', ''] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readFailed, setReadFailed] = useState(false);
  const [notice, setNotice] = useState('');
  // Fuseau du téléphone, lu après l'affichage (jamais au rendu serveur).
  const [zone, setZone] = useState('');
  useEffect(() => { try { setZone(zoneLabel(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', -new Date().getTimezoneOffset())); } catch { setZone(''); } }, []);
  // Une panne de lecture n'est jamais affichée comme « aucun rendez-vous » ; la réponse d'une autre entreprise est ignorée.
  const load = (forBusiness = businessId) => { setReadFailed(false); return request<Appointment[]>(`/v2/businesses/${forBusiness}/appointments`).then(r => { if (forBusiness === businessId) setItems(r); }).catch(e => { reportLoadError(e); if (forBusiness === businessId) { setItems(null); setReadFailed(true); } }); };
  useEffect(() => { setItems(null); void load(businessId); }, [businessId]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); setError(''); setNotice('');
    try {
      const slots = form.slots.filter(Boolean).map(s => new Date(s).toISOString());
      const made = await request<{ duplicate?: boolean }>(`/v2/businesses/${businessId}/appointments`, { method: 'POST', body: JSON.stringify({ ...form, slots }) });
      setNotice(made.duplicate ? 'Cette demande existe déjà : elle n’a pas été envoyée une seconde fois.' : 'Demande envoyée. Elle attend qu’un expert choisisse un créneau : le rendez-vous n’est pas encore confirmé.');
      setForm({ ...form, topic: '', slots: ['', '', ''] }); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Envoi impossible.'); } finally { setBusy(false); }
  }
  async function cancel(id: string) { if (!confirm('Annuler ce rendez-vous ?')) return; try { await request(`/v2/businesses/${businessId}/appointments/${id}/cancel`, { method: 'POST', body: '{}' }); await load(); } catch (err) { setError(err instanceof Error ? err.message : 'Annulation impossible.'); } }
  return <section className="one-panel pv-box">
    <h3><CalendarClock size={22} /> Rendez-vous avec un expert</h3>
    <p>Un avocat, notaire, expert-comptable ou autre professionnel partenaire, validé par Legalis Africa et exerçant dans ton pays, choisit l’un de tes créneaux. Ses honoraires sont indiqués à la confirmation et réglés directement avec lui ; Sankofa perçoit des frais de réservation de 10 % de ces honoraires.</p>
    {readFailed ? <p role="alert" className="pv-error">Tes rendez-vous n’ont pas pu être lus. Rien n’a été supprimé. <Button size="sm" variant="outline" onClick={() => void load()}>Réessayer</Button></p> : items === null ? <p><LoaderCircle className="animate-spin" size={16} /> Chargement…</p> : items.length > 0 && <ul style={{ display: 'grid', gap: 10, margin: '12px 0' }}>{items.map(a => <li key={a.id} className="one-panel" style={{ padding: 12 }}>
      <strong>{PROFESSION_LABELS[a.profession]} · {APPOINTMENT_MODES[a.mode]}</strong> — <em>{APPOINTMENT_STATUS[a.status]}</em>
      <p style={{ margin: '4px 0' }}>{a.topic}</p>
      {a.scheduledAt ? <p><CheckCircle2 size={14} /> {when(a.scheduledAt)}{a.fee !== null && ` · Honoraires annoncés : ${fcfa(a.fee)}`}</p> : <p><small>Créneaux proposés : {a.slots.map(when).join(' · ')}</small></p>}
      {isOwner && a.status === 'CONFIRMED' && a.bookingFee && !a.bookingPaidAt && <PayBookingButton kind="APPOINTMENT" targetId={a.id} amount={a.bookingFee} country={country} />}
      {a.bookingPaidAt && <p><small>Frais de réservation payés.</small></p>}
      {a.partnerNote && <p><small>Message de l’expert : {a.partnerNote}</small></p>}
      {isOwner && (a.status === 'REQUESTED' || a.status === 'CONFIRMED') && <Button size="sm" variant="outline" onClick={() => void cancel(a.id)}><XCircle size={14} />Annuler</Button>}
    </li>)}</ul>}
    {isOwner && !subscribed ? <div className="c5-lock" aria-label="Abonnement requis"><LockKeyhole size={20} /><p className="c5-note">Abonne-toi pour demander un rendez-vous avec un expert : TPE 5 000 FCFA / mois ou PME 15 000 FCFA / mois.</p>{onSubscribe && <button className="c5-btn" onClick={onSubscribe}>Voir les abonnements →</button>}</div> : isOwner ? <form className="pv-form" onSubmit={submit}>
      <label>Type d’expert<select value={form.profession} onChange={e => setForm({ ...form, profession: e.target.value })}>{APPOINTMENT_PROFESSIONS.map(p => <option key={p} value={p}>{PROFESSION_LABELS[p]}</option>)}</select></label>
      <label>Format<select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })}>{Object.entries(APPOINTMENT_MODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label>Ton besoin<textarea required minLength={5} maxLength={1000} rows={3} value={form.topic} onChange={e => setForm({ ...form, topic: e.target.value })} placeholder="Ex. relire mon bail commercial avant signature" /></label>
      {form.slots.map((s, i) => <label key={i}>Créneau {i + 1}{i > 0 && ' (facultatif)'}<input type="datetime-local" required={i === 0} value={s} onChange={e => { const slots = [...form.slots]; slots[i] = e.target.value; setForm({ ...form, slots }); }} /></label>)}
      {zone && <p className="pv-note">Les heures sont celles de ton téléphone : {zone}. L’expert voit chaque créneau dans son heure locale.</p>}
      {error && <p role="alert" className="pv-error">{error}</p>}
      {notice && <p role="status" className="pv-note">{notice}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Demander un rendez-vous'}</Button>
    </form> : <p className="pv-note">La demande de rendez-vous est réservée au dirigeant.</p>}
  </section>;
}

/** Côté partenaire : demandes ouvertes de son pays et de sa profession, et rendez-vous confirmés. */
export function PartnerAppointments() {
  const [data, setData] = useState<{ open: Appointment[]; mine: Appointment[] } | null>(null);
  const [error, setError] = useState('');
  const [readFailed, setReadFailed] = useState(false);
  const load = () => { setReadFailed(false); return request<{ open: Appointment[]; mine: Appointment[] }>('/v2/partner/appointments').then(setData).catch(e => { reportLoadError(e); setReadFailed(true); }); };
  useEffect(() => { void load(); }, []);
  async function act(id: string, action: 'accept' | 'done', body: object = {}) { setError(''); try { await request(`/v2/partner/appointments/${id}/${action}`, { method: 'POST', body: JSON.stringify(body) }); await load(); } catch (err) { setError(err instanceof Error ? err.message : 'Action impossible.'); } }
  if (readFailed && !data) return <section className="one-panel pv-box"><h3><CalendarClock size={22} /> Demandes de rendez-vous</h3><p role="alert" className="pv-error">Les demandes n’ont pas pu être lues. <Button size="sm" variant="outline" onClick={() => void load()}>Réessayer</Button></p></section>;
  if (!data) return null;
  return <section className="one-panel pv-box">
    <h3><CalendarClock size={22} /> Demandes de rendez-vous</h3>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {!data.open.length ? <p>Aucune demande en attente dans ton pays et ta profession.</p> : data.open.map(a => <AcceptCard key={a.id} a={a} onAccept={(slot, fee, note) => act(a.id, 'accept', { slot, fee, note })} />)}
    {data.mine.length > 0 && <><h4>Mes rendez-vous</h4><ul>{data.mine.map(a => <li key={a.id}>{a.businessName} · {a.scheduledAt && when(a.scheduledAt)} · {APPOINTMENT_MODES[a.mode]} — <em>{APPOINTMENT_STATUS[a.status]}</em> {a.status === 'CONFIRMED' && <Button size="sm" variant="outline" onClick={() => void act(a.id, 'done')}>Marquer terminé</Button>}</li>)}</ul></>}
  </section>;
}

function AcceptCard({ a, onAccept }: { a: Appointment; onAccept: (slot: string, fee: string, note: string) => void }) {
  const [slot, setSlot] = useState(a.slots[0] ?? '');
  const [fee, setFee] = useState('');
  const [note, setNote] = useState('');
  return <form className="one-panel pv-form" style={{ padding: 12, marginBottom: 10 }} onSubmit={e => { e.preventDefault(); onAccept(slot, fee, note); }}>
    <strong>{a.businessName} · {a.businessCity} · {APPOINTMENT_MODES[a.mode]}</strong>
    <p>{a.topic}</p>
    <label>Créneau retenu<select value={slot} onChange={e => setSlot(e.target.value)}>{a.slots.map(s => <option key={s} value={s}>{when(s)}</option>)}</select></label>
    <label>Honoraires annoncés en FCFA (facultatif)<input type="number" min={0} step={1} value={fee} onChange={e => setFee(e.target.value)} /></label>
    <label>Message au client (facultatif)<input maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label>
    <Button type="submit">Accepter ce rendez-vous</Button>
  </form>;
}
