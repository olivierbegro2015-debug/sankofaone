// Back-office: partner commission rate and payouts (global administrators only, checked by the engine).
import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { request } from './api';
import { countryName } from './countries';
import { bpToPercent, percentToBp } from './partnerClientele';

type Item = { id: string; organization: string; country: string; phone: string; product: string; base: number; rateBp: number; amount: number; status: 'DUE' | 'PAID' | 'CANCELLED'; createdAt: string; paidAt: string | null; paidReference: string | null };
type Data = { rateBp: number; updatedAt: string | null; items: Item[] };
const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso));
const PRODUCT: Record<string, string> = { FORMALISATION: 'Création', TPE: 'Abonnement TPE', PME: 'Abonnement PME', TPE_AN: 'Abonnement TPE à l’année', PME_AN: 'Abonnement PME à l’année', UPGRADE: 'Passage à PME' };

export function AdminPartnerCommissions() {
  const [d, setD] = useState<Data | null>(null);
  const [rate, setRate] = useState('');
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Data>('/v2/admin/partner-commissions', { fresh: true }).then(x => { setD(x); setRate(bpToPercent(x.rateBp)); }).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.')); }, []);
  useEffect(load, [load]);
  async function saveRate(e: React.FormEvent) {
    e.preventDefault(); setError(''); setMsg('');
    const bp = percentToBp(rate);
    if (bp === null) { setError('Indique un taux entre 0 et 50 %.'); return; }
    try { await request('/v2/admin/partner-commissions/rate', { method: 'POST', body: JSON.stringify({ rateBp: bp }) }); setMsg(`Taux enregistré : ${bpToPercent(bp)} %. Il s’applique aux prochains paiements.`); load(); }
    catch (x) { setError(x instanceof Error ? x.message : 'Enregistrement impossible.'); }
  }
  async function paid(i: Item) {
    setError(''); setMsg('');
    try { await request(`/v2/admin/partner-commissions/${i.id}/paid`, { method: 'POST', body: JSON.stringify({ reference: refs[i.id] ?? '' }) }); load(); }
    catch (x) { setError(x instanceof Error ? x.message : 'Action impossible.'); }
  }
  if (!d) return error ? <p role="alert" className="pv-error">{error}</p> : <p>Chargement…</p>;
  const due = d.items.filter(i => i.status === 'DUE');
  return <section className="one-panel pv-box">
    <h3><Wallet size={18} aria-hidden /> Commissions des partenaires</h3>
    <p className="pv-note">Pourcentage de chaque paiement à SANKOFA ONE (création, abonnements) d’un client amené par un partenaire. Le client garde sa remise sur son premier paiement.</p>
    <form onSubmit={saveRate} className="c5-actions">
      <label className="c5-field">Taux de commission (%)<input className="c5-input" inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} /></label>
      <button className="c5-btn" type="submit">Enregistrer le taux</button>
    </form>
    {d.rateBp === 0 && <p className="pv-note">Aucun taux fixé : aucune commission n’est comptée pour l’instant.</p>}
    {msg && <p role="status">{msg}</p>}
    {error && <p role="alert" className="pv-error">{error}</p>}
    <h4>À verser ({due.length}) · {fcfa(due.reduce((a, i) => a + i.amount, 0))}</h4>
    {due.length === 0 ? <p className="pv-note">Aucune commission à verser.</p> : <div className="pv-list">{due.map(i => <article key={i.id} className="pv-item">
      <div><strong>{fcfa(i.amount)}</strong> · {i.organization} · {countryName(i.country)}<br /><small>{PRODUCT[i.product] ?? i.product} · {fcfa(i.base)} à {bpToPercent(i.rateBp)} % · {day(i.createdAt)} · {i.phone}</small></div>
      <div className="c5-actions"><input className="c5-input" aria-label="Référence du versement" placeholder="Référence du versement" maxLength={120} value={refs[i.id] ?? ''} onChange={e => setRefs({ ...refs, [i.id]: e.target.value })} />
        <button type="button" className="c5-btn small" disabled={!(refs[i.id] ?? '').trim()} onClick={() => void paid(i)}>Marquer versée</button></div>
    </article>)}</div>}
    {d.items.some(i => i.status === 'CANCELLED') && <details><summary>Annulées (client remboursé)</summary><ul>{d.items.filter(i => i.status === 'CANCELLED').map(i => <li key={i.id}>{fcfa(i.amount)} · {i.organization} · {day(i.createdAt)}</li>)}</ul></details>}
    {d.items.some(i => i.status === 'PAID') && <details><summary>Déjà versées</summary><ul>{d.items.filter(i => i.status === 'PAID').map(i => <li key={i.id}>{fcfa(i.amount)} · {i.organization} · réf. {i.paidReference} · {i.paidAt ? day(i.paidAt) : ''}</li>)}</ul></details>}
  </section>;
}
