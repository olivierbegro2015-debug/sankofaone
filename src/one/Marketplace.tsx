import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { CreditCard, PackagePlus, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { request } from './api';
import { startBookingPayment } from './payments.functions';
import { ORDER_STATUS } from './marketplace';
import { PROFESSION_LABELS } from './PartnerView';
import { Button } from '@/components/ui/button';
import { fcfa } from './money';
import { currentAppLang } from './appI18n';
import { chargeNotice } from './countryPresentation';
import { usePriceFmt } from './usePriceFmt';

type Service = { id: string; title: string; description: string; price: number; bookingFee: number; delayDays: number; profession: string; active: boolean; organization?: string };
type Order = { id: string; businessName: string | null; businessCity: string | null; title: string; price: number; bookingFee: number; note: string | null; status: keyof typeof ORDER_STATUS };
type Product = { id: string; name: string; description: string; price: number | null };

export function PayBookingButton({ kind, targetId, amount, country = 'CI' }: { kind: 'APPOINTMENT' | 'SERVICE'; targetId: string; amount: number; country?: string | undefined }) {
  const { rates } = usePriceFmt(country);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function pay() {
    const notice = chargeNotice(country, amount, currentAppLang(), rates);
    if (notice && !window.confirm(notice)) return;
    setBusy(true); setMsg('');
    try { const r = await startBookingPayment({ data: { kind, targetId } }); if (r.ok) window.location.assign(r.url); else setMsg(r.message); }
    catch { setMsg('Paiement impossible pour le moment.'); } finally { setBusy(false); }
  }
  return <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 4 }}>
    <Button size="sm" disabled={busy} onClick={() => void pay()}><CreditCard size={14} />Payer les frais de réservation ({fcfa(amount)})</Button>
    {msg && <small role="alert" className="pv-error">{msg}</small>}
  </span>;
}

/** Côté client : prestations des experts partenaires de son pays et ses commandes. */
export function Marketplace({ businessId, isOwner, country }: { businessId: string; isOwner: boolean; country?: string | undefined }) {
  const [services, setServices] = useState<Service[] | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const load = () => Promise.all([
    request<Service[]>(`/v2/businesses/${businessId}/marketplace`).then(setServices).catch(e => { reportLoadError(e); setServices([]); }),
    request<Order[]>(`/v2/businesses/${businessId}/orders`).then(setOrders).catch(e => { reportLoadError(e); setOrders([]); }),
  ]);
  useEffect(() => { void load(); }, [businessId]);
  async function order(s: Service) {
    const note = prompt(`Commander « ${s.title} » (${fcfa(s.price)}) ?\nFrais de réservation Sankofa : ${fcfa(s.bookingFee)}.\nPrécisions pour l’expert (facultatif) :`, '');
    if (note === null) return; setError('');
    try { await request(`/v2/businesses/${businessId}/orders`, { method: 'POST', body: JSON.stringify({ serviceId: s.id, note: note || undefined }) }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Commande impossible.'); }
  }
  async function cancel(id: string) { if (!confirm('Annuler cette commande ?')) return; try { await request(`/v2/businesses/${businessId}/orders/${id}/cancel`, { method: 'POST', body: '{}' }); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Annulation impossible.'); } }
  return <section className="one-panel pv-box">
    <h3><ShoppingBag size={22} /> Place de marché des experts</h3>
    <p>Prestations à prix annoncé par des professionnels validés par Legalis Africa dans ton pays. Tu paies à Sankofa des frais de réservation de 10 % ; les honoraires se règlent directement avec l’expert.</p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {orders.length > 0 && <><h4>Mes commandes</h4><ul style={{ display: 'grid', gap: 8, marginBottom: 14 }}>{orders.map(o => <li key={o.id} className="one-panel" style={{ padding: 10 }}>
      <strong>{o.title}</strong> · {fcfa(o.price)} — <em>{ORDER_STATUS[o.status]}</em>
      {isOwner && o.status === 'AWAITING_PAYMENT' && <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}><PayBookingButton kind="SERVICE" targetId={o.id} amount={o.bookingFee} country={country} /><Button size="sm" variant="outline" onClick={() => void cancel(o.id)}>Annuler</Button></div>}
    </li>)}</ul></>}
    {services === null ? <p>Chargement…</p> : !services.length ? <p>Aucune prestation publiée dans ton pays pour le moment.</p> :
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>{services.map(s => <article key={s.id} className="one-panel" style={{ padding: 12 }}>
        <small>{PROFESSION_LABELS[s.profession]} · {s.organization}</small>
        <h4 style={{ margin: '4px 0' }}>{s.title}</h4>
        <p style={{ fontSize: 14 }}>{s.description}</p>
        <p><strong>{fcfa(s.price)}</strong> · {s.delayDays} j</p>
        {isOwner && <Button size="sm" onClick={() => void order(s)}>Commander</Button>}
      </article>)}</div>}
  </section>;
}

/** Côté partenaire : publier ses prestations et traiter les commandes payées. */
export function PartnerServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [form, setForm] = useState({ title: '', description: '', price: '', delayDays: '3' });
  const [error, setError] = useState('');
  const load = () => Promise.all([
    request<Service[]>('/v2/partner/services').then(setServices).catch(e => { reportLoadError(e); setServices([]); }),
    request<Order[]>('/v2/partner/orders').then(setOrders).catch(e => { reportLoadError(e); setOrders([]); }),
  ]);
  useEffect(() => { void load(); }, []);
  async function run(p: Promise<unknown>) { setError(''); try { await p; await load(); return true; } catch (e) { setError(e instanceof Error ? e.message : 'Action impossible.'); return false; } }
  return <section className="one-panel pv-box">
    <h3><Store size={22} /> Mes prestations sur la place de marché</h3>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {orders.length > 0 && <><h4>Commandes reçues</h4><ul>{orders.map(o => <li key={o.id}>{o.businessName} · {o.title} · {fcfa(o.price)} — <em>{ORDER_STATUS[o.status]}</em>{o.note && <><br /><small>{o.note}</small></>} {o.status === 'PAID' && <Button size="sm" onClick={() => void run(request(`/v2/partner/orders/${o.id}/accept`, { method: 'POST', body: '{}' }))}>Accepter</Button>}{o.status === 'ACCEPTED' && <Button size="sm" variant="outline" onClick={() => void run(request(`/v2/partner/orders/${o.id}/deliver`, { method: 'POST', body: '{}' }))}>Marquer livrée</Button>}</li>)}</ul></>}
    {services.length > 0 && <ul>{services.map(s => <li key={s.id}>{s.title} · {fcfa(s.price)} · {s.delayDays} j {s.active ? '' : '(masquée)'} <Button size="sm" variant="outline" onClick={() => void run(request(`/v2/partner/services/${s.id}`, { method: 'PATCH', body: JSON.stringify({ active: !s.active }) }))}>{s.active ? 'Masquer' : 'Republier'}</Button></li>)}</ul>}
    <form className="pv-form" onSubmit={async e => { e.preventDefault(); if (await run(request('/v2/partner/services', { method: 'POST', body: JSON.stringify({ title: form.title, description: form.description, price: Number(form.price), delayDays: Number(form.delayDays) }) }))) setForm({ title: '', description: '', price: '', delayDays: '3' }); }}>
      <label>Titre de la prestation<input required minLength={3} maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ex. Rédaction de statuts SARL" /></label>
      <label>Description<textarea required minLength={10} maxLength={1500} rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
      <label>Prix en FCFA<input required type="number" min={1000} step={1} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
      <label>Délai (jours)<input required type="number" min={1} max={365} value={form.delayDays} onChange={e => setForm({ ...form, delayDays: e.target.value })} /></label>
      <Button type="submit"><PackagePlus size={16} />Publier la prestation</Button>
    </form>
  </section>;
}

/** Côté dirigeant : produits affichés sur le profil public de l'entreprise. */
export function BusinessShop({ businessId }: { businessId: string }) {
  const [items, setItems] = useState<Product[]>([]);
  const [form, setForm] = useState({ name: '', description: '', price: '' });
  const [error, setError] = useState('');
  useEffect(() => { request<Product[]>(`/v2/businesses/${businessId}/products`).then(setItems).catch(e => { reportLoadError(e); setItems([]); }); }, [businessId]);
  async function run(p: Promise<Product[]>) { setError(''); try { setItems(await p); return true; } catch (e) { setError(e instanceof Error ? e.message : 'Action impossible.'); return false; } }
  return <section className="one-panel pv-box">
    <h3><Store size={22} /> Ma boutique</h3>
    <p>Tes produits et services apparaissent sur ton profil public dans l’annuaire, une fois le profil publié. Les acheteurs te contactent directement.</p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items.length > 0 && <ul>{items.map(p => <li key={p.id}>{p.name}{p.price !== null && ` · ${fcfa(p.price)}`} <Button size="sm" variant="outline" aria-label={`Retirer ${p.name}`} onClick={() => void run(request<Product[]>(`/v2/businesses/${businessId}/products/${p.id}`, { method: 'DELETE' }))}><Trash2 size={14} /></Button></li>)}</ul>}
    <form className="pv-form" onSubmit={async e => { e.preventDefault(); if (await run(request<Product[]>(`/v2/businesses/${businessId}/products`, { method: 'POST', body: JSON.stringify({ name: form.name, description: form.description, price: form.price === '' ? null : Number(form.price) }) }))) setForm({ name: '', description: '', price: '' }); }}>
      <label>Produit ou service<input required minLength={2} maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <label>Description (facultatif)<input maxLength={800} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
      <label>Prix en FCFA (facultatif)<input type="number" min={0} step={1} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
      <Button type="submit"><PackagePlus size={16} />Ajouter</Button>
    </form>
  </section>;
}
