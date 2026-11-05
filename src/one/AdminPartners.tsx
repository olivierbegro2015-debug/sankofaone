import { useCallback, useEffect, useState } from 'react';
import { request } from './api';
import { countryName } from './countries';
import { PROFESSION_LABELS } from './PartnerView';
import { Button } from '@/components/ui/button';

type Item = { id: string; name: string; email: string; profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string | null; status: string; createdAt: string };
const STATUS: Record<string, string> = { PENDING: 'À vérifier', APPROVED: 'Actif', REJECTED: 'Refusé' };

export function AdminPartners() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Item[]>('/v2/admin/partners').then(setItems).catch(e => { setItems([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); }); }, []);
  useEffect(load, [load]);
  async function decide(id: string, decision: 'APPROVED' | 'REJECTED') {
    setError('');
    try { await request(`/v2/admin/partners/${id}`, { method: 'POST', body: JSON.stringify({ decision, verified: checked[id] === true }) }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Décision impossible.'); }
  }
  return <section className="one-panel pv-box">
    <h3>Partenaires professionnels</h3>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items === null ? <p>Chargement…</p> : items.length === 0 ? <p>Aucune candidature pour le moment.</p> :
      <div className="pv-list">{items.map(i => <article key={i.id} className="pv-item">
        <div><strong>{i.organization}</strong> · {PROFESSION_LABELS[i.profession]} · {countryName(i.country)}<br /><small>{i.name} · {i.email} · {i.phone} · n° {i.registrationNumber}</small>{i.message && <p>{i.message}</p>}</div>
        <div className="pv-actions"><span className={`pv-status pv-${i.status.toLowerCase()}`}>{STATUS[i.status]}</span>
          {i.status !== 'APPROVED' && <><label><input type="checkbox" checked={checked[i.id] === true} onChange={e => setChecked({ ...checked, [i.id]: e.target.checked })} /> Inscription ou agrément vérifié</label><Button size="sm" onClick={() => decide(i.id, 'APPROVED')}>Activer</Button></>}
          {i.status !== 'REJECTED' && <Button size="sm" variant="outline" onClick={() => decide(i.id, 'REJECTED')}>{i.status === 'APPROVED' ? 'Retirer l’accès' : 'Refuser'}</Button>}
        </div>
      </article>)}</div>}
  </section>;
}
