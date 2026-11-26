// Gérer · Billets d'avion pour une mission, via une agence de voyages partenaire validée du même pays.
import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { CheckCircle2, LoaderCircle, Plane, XCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import './v5/homeSectionsTerms';
import { COUNTRIES } from './countries';
import { MAX_TRAVELERS, TRAVEL_CABINS, TRAVEL_STATUS, travelQuoteError, travelRequestError, type TravelCabin, type TravelStatus } from './travel';

type Quote = { amount: number; currency: string; validUntil: string; note: string | null };
type Travel = { id: string; origin: string; destination: string; departDate: string; returnDate: string | null; travelers: number; travelerNames?: string; cabin: TravelCabin; flexible: boolean; purpose: string; status: TravelStatus; agencyName?: string | null; quote: Quote | null; ticketReference: string | null; revision: number; createdAt: string };
type AgencyTravel = Travel & { businessName: string | null; businessCity: string | null; contact: { travelerNames: string; name: string; email: string | null; phone: string | null } | null };
const today = () => new Date().toISOString().slice(0, 10);
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const money = (q: Quote) => `${q.amount.toLocaleString('fr-FR')} ${q.currency}`;
const route = (t: Travel) => `${t.origin} → ${t.destination}${t.returnDate ? ` → ${t.origin}` : ''}`;
const EMPTY = { origin: '', destination: '', departDate: '', returnDate: '', travelers: 1, travelerNames: '', cabin: 'ECONOMY' as TravelCabin, flexible: false, purpose: '' };

/** Côté dirigeant : demander un billet, recevoir le devis d'une agence, l'accepter, suivre l'émission. */
export function TravelRequests({ businessId, isOwner }: { businessId: string; isOwner: boolean }) {
  const [items, setItems] = useState<Travel[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/v2/businesses/${businessId}/travel`;
  const load = () => request<Travel[]>(base, { fresh: true }).then(setItems).catch(e => { reportLoadError(e); setItems([]); });
  useEffect(() => { void load(); }, [businessId]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...form, returnDate: form.returnDate || undefined, travelers: Number(form.travelers) };
    const err = travelRequestError(body, today()); if (err) { setError(L(err)); return; }
    setBusy(true); setError('');
    try { await request(base, { method: 'POST', body: JSON.stringify(body) }); setForm(EMPTY); await load(); }
    catch (er) { setError(er instanceof Error ? er.message : L('Envoi impossible.')); } finally { setBusy(false); }
  }
  async function act(t: Travel, action: 'accept' | 'cancel') {
    if (action === 'cancel' && !confirm(L('Annuler cette demande de billet ?'))) return;
    setError('');
    try { await request(`${base}/${t.id}/${action}`, { method: 'POST', body: JSON.stringify({ revision: t.revision }) }); await load(); }
    catch (er) { setError(er instanceof Error ? er.message : L('Action impossible.')); }
  }
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  return <section className="c5-panel" id="c5-travel" aria-label={L('Billet d’avion pour une mission')}>
    <h2 className="c5-panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Plane size={20} /> {L('Billet d’avion pour une mission')}</h2>
    <p className="c5-note">{L('Une agence de voyages partenaire, vérifiée par Legalis Africa et installée dans ton pays, t’envoie un devis. Le billet est réglé directement à l’agence.')}</p>
    {items === null ? <p className="c5-note"><LoaderCircle size={14} className="animate-spin" /> {L('Chargement…')}</p> : items.length > 0 && <div className="c5-rows">{items.map(t => <div key={t.id} className="c5-row tr-row">
      <span><b>{route(t)}</b> · {day(t.departDate)}{t.returnDate ? ` – ${day(t.returnDate)}` : ''} · {t.travelers} {L(t.travelers > 1 ? 'voyageurs' : 'voyageur')} · {L(TRAVEL_CABINS[t.cabin])}
        <small>{L(TRAVEL_STATUS[t.status])}{t.agencyName ? ` · ${t.agencyName}` : ''}{t.quote ? ` · ${money(t.quote)} · ${L('valable jusqu’au')} ${day(t.quote.validUntil)}` : ''}{t.ticketReference ? ` · ${L('référence')} ${t.ticketReference}` : ''}</small>
        {t.quote?.note && <small>{L('Message de l’agence')} : {t.quote.note}</small>}
        <small>{t.purpose}</small></span>
      {isOwner && <span className="c5-actions">
        {t.status === 'QUOTED' && t.quote && t.quote.validUntil >= today() && <button type="button" className="c5-btn small" onClick={() => void act(t, 'accept')}><CheckCircle2 size={14} />{L('Accepter le devis')}</button>}
        {(t.status === 'REQUESTED' || t.status === 'QUOTED' || t.status === 'ACCEPTED') && <button type="button" className="c5-btn small secondary" onClick={() => void act(t, 'cancel')}><XCircle size={14} />{L('Annuler')}</button>}
      </span>}
    </div>)}</div>}
    {isOwner ? <form className="c5-form" onSubmit={submit}>
      <label className="c5-field">{L('Ville de départ')}<input value={form.origin} onChange={set('origin')} maxLength={80} required placeholder="Abidjan" /></label>
      <label className="c5-field">{L('Ville d’arrivée')}<input value={form.destination} onChange={set('destination')} maxLength={80} required /></label>
      <label className="c5-field">{L('Départ')}<input type="date" min={today()} value={form.departDate} onChange={set('departDate')} required /></label>
      <label className="c5-field">{L('Retour (facultatif)')}<input type="date" min={form.departDate || today()} value={form.returnDate} onChange={set('returnDate')} /></label>
      <label className="c5-field">{L('Nombre de voyageurs')}<input type="number" min={1} max={MAX_TRAVELERS} value={form.travelers} onChange={set('travelers')} required /></label>
      <label className="c5-field">{L('Classe')}<select value={form.cabin} onChange={set('cabin')}>{Object.entries(TRAVEL_CABINS).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
      <label className="c5-field c5-span">{L('Noms des voyageurs, comme sur le passeport')}<input value={form.travelerNames} onChange={set('travelerNames')} maxLength={500} required /></label>
      <label className="c5-field c5-span">{L('Objet de la mission')}<textarea rows={2} value={form.purpose} onChange={set('purpose')} maxLength={500} required placeholder={L('Ex. salon professionnel, rendez-vous client, formation')} /></label>
      <label className="c5-td-sub c5-span"><input type="checkbox" checked={form.flexible} onChange={set('flexible')} /> {L('Mes dates peuvent bouger de quelques jours')}</label>
      {error && <p role="alert" className="one-r-error c5-span">{error}</p>}
      <div className="c5-actions c5-span"><button type="submit" className="c5-btn" disabled={busy}><Plane size={16} />{busy ? L('Envoi…') : L('Demander un devis')}</button></div>
    </form> : <p className="c5-note">{L('La demande de billet est réservée au dirigeant.')}</p>}
  </section>;
}

/** Côté agence de voyages partenaire : demandes ouvertes de son pays, devis, émission du billet. */
export function PartnerTravel({ country }: { country: string }) {
  const [data, setData] = useState<{ open: AgencyTravel[]; mine: AgencyTravel[] } | null>(null);
  const [error, setError] = useState('');
  const load = () => request<{ open: AgencyTravel[]; mine: AgencyTravel[] }>('/v2/partner/travel', { fresh: true }).then(setData).catch(e => { setError((e as Error).message); setData({ open: [], mine: [] }); });
  useEffect(() => { void load(); }, []);
  async function send(t: AgencyTravel, action: 'quote' | 'ticket', body: object) {
    setError('');
    try { await request(`/v2/partner/travel/${t.id}/${action}`, { method: 'POST', body: JSON.stringify({ ...body, revision: t.revision }) }); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  if (!data) return null;
  const currency = COUNTRIES.find(c => c.code === country)?.currency ?? 'XOF';
  return <section className="one-panel pv-box" aria-label="Demandes de billets">
    <h3><Plane size={22} /> Demandes de billets d’avion</h3>
    <p>Les entreprises de ton pays décrivent leur mission ; envoie ton devis. Les noms des voyageurs et le contact du dirigeant s’affichent quand il accepte ton devis.</p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    <h4>Demandes ouvertes · {data.open.length}</h4>
    {data.open.length ? data.open.map(t => <AgencyCard key={t.id} t={t} currency={currency} onQuote={b => void send(t, 'quote', b)} />) : <p className="pv-note">Aucune demande ouverte pour le moment.</p>}
    {data.mine.length > 0 && <><h4>Mes devis et billets · {data.mine.length}</h4>{data.mine.map(t => <AgencyCard key={t.id} t={t} currency={currency} onQuote={b => void send(t, 'quote', b)} onTicket={reference => void send(t, 'ticket', { reference })} />)}</>}
  </section>;
}

function AgencyCard({ t, currency, onQuote, onTicket }: { t: AgencyTravel; currency: string; onQuote: (b: object) => void; onTicket?: (reference: string) => void }) {
  const [q, setQ] = useState({ amount: t.quote ? String(t.quote.amount) : '', currency: t.quote?.currency ?? currency, validUntil: t.quote?.validUntil ?? '', note: t.quote?.note ?? '' });
  const [ref, setRef] = useState('');
  const [err, setErr] = useState('');
  const quote = () => { const b = { ...q, amount: Number(q.amount), currency: q.currency.toUpperCase() }; const e = travelQuoteError(b, today(), t.departDate); if (e) { setErr(e); return; } setErr(''); onQuote(b); };
  return <div className="one-panel" style={{ padding: 12, margin: '8px 0' }}>
    <strong>{route(t)}</strong> · {day(t.departDate)}{t.returnDate ? ` – ${day(t.returnDate)}` : ''} · {t.travelers} voyageur{t.travelers > 1 ? 's' : ''} · {TRAVEL_CABINS[t.cabin]}{t.flexible ? ' · dates flexibles' : ''} — <em>{TRAVEL_STATUS[t.status]}</em>
    <p style={{ margin: '4px 0' }}>{t.businessName}{t.businessCity ? ` · ${t.businessCity}` : ''} · {t.purpose}</p>
    {t.quote && <p><small>Ton devis : {money(t.quote)} · valable jusqu’au {day(t.quote.validUntil)}</small></p>}
    {t.ticketReference && <p><small>Billet émis · référence {t.ticketReference}</small></p>}
    {t.contact && <p><small>Voyageurs : {t.contact.travelerNames} · Dirigeant : {t.contact.name}{t.contact.email ? ` · ${t.contact.email}` : ''}{t.contact.phone ? ` · ${t.contact.phone}` : ''}</small></p>}
    {(t.status === 'REQUESTED' || t.status === 'QUOTED') && <div className="pv-form">
      <label>Prix total<input inputMode="numeric" value={q.amount} onChange={e => setQ({ ...q, amount: e.target.value.replace(/[^\d]/g, '') })} /></label>
      <label>Devise<input maxLength={3} value={q.currency} onChange={e => setQ({ ...q, currency: e.target.value.toUpperCase() })} /></label>
      <label>Devis valable jusqu’au<input type="date" min={today()} max={t.departDate} value={q.validUntil} onChange={e => setQ({ ...q, validUntil: e.target.value })} /></label>
      <label>{L('Message (facultatif)')}<textarea rows={2} maxLength={1000} value={q.note} onChange={e => setQ({ ...q, note: e.target.value })} placeholder="Compagnie, escales, bagages, conditions d’annulation" /></label>
      {err && <p role="alert" className="pv-error">{err}</p>}
      <button type="button" className="c5-btn small" onClick={quote}>{t.status === 'QUOTED' ? 'Mettre à jour mon devis' : 'Envoyer mon devis'}</button>
    </div>}
    {t.status === 'ACCEPTED' && onTicket && <div className="pv-form">
      <label>Référence de réservation ou numéro du billet<input maxLength={40} value={ref} onChange={e => setRef(e.target.value.toUpperCase())} /></label>
      <button type="button" className="c5-btn small" disabled={ref.trim().length < 2} onClick={() => onTicket(ref)}>Indiquer le billet émis</button>
    </div>}
  </div>;
}
