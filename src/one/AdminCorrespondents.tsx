// Lot 5 : correspondants par ville (Côte d'Ivoire). Un admin CI propose ; seule l'administration globale valide ou suspend.
import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { request } from './api';
import { userErrorText } from './userError';

type Corr = { id: string; cityLabel: string; name: string; phone: string; note: string; status: 'PROPOSED' | 'VALIDATED' | 'SUSPENDED'; validatedAt: string | null; revision: number };
const STATUS = { PROPOSED: 'Proposé', VALIDATED: 'Validé', SUSPENDED: 'Suspendu' } as const;

export function AdminCorrespondents() {
  const [data, setData] = useState<{ global: boolean; items: Corr[] } | null>(null);
  const [form, setForm] = useState({ cityLabel: '', name: '', phone: '', note: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const load = () => request<{ global: boolean; items: Corr[] }>('/v2/admin/regional-deposit/correspondents', { fresh: true }).then(setData).catch(e => setMsg(userErrorText(e, 'Les correspondants n’ont pas pu être chargés.')));
  useEffect(() => { void load(); }, []);
  const post = async (key: string, path: string, body: unknown, ok: string) => {
    setBusy(key); setMsg('');
    try { await request(path, { method: 'POST', body: JSON.stringify(body) }); setMsg(ok); await load(); return true; } catch (e) { setMsg(userErrorText(e, 'L’opération n’a pas abouti.')); return false; } finally { setBusy(''); }
  };
  return <section className="c5-panel" aria-labelledby="corr-title">
    <h2 className="c5-panel-title" id="corr-title"><Users size={18} /> Correspondants en région (Côte d’Ivoire)</h2>
    {!data ? <p>{msg || 'Chargement…'}</p> : <>
      {!data.items.length ? <p style={{ margin: '12px 0' }}>Aucun correspondant pour le moment.</p> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>Ville</th><th>Correspondant</th><th>État</th><th>Actions</th></tr></thead>
        <tbody>{data.items.map(c => <tr key={c.id}><td><strong>{c.cityLabel}</strong></td><td>{c.name}<br /><small>{c.phone}{c.note ? ` · ${c.note}` : ''}</small></td><td>{STATUS[c.status]}{c.validatedAt ? <><br /><small>visa le {c.validatedAt.slice(0, 10)}</small></> : null}</td>
          <td>{data.global && <div className="c5-actions" style={{ marginTop: 0 }}>
            {c.status !== 'VALIDATED' && <button type="button" className="c5-btn small" disabled={Boolean(busy)} onClick={() => { if (window.confirm(`Valider ${c.name} pour ${c.cityLabel} ?`)) void post(c.id, `/v2/admin/regional-deposit/correspondents/${c.id}/validate`, { revision: c.revision }, 'Correspondant validé.'); }}>Valider</button>}
            {c.status === 'VALIDATED' && <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void post(c.id, `/v2/admin/regional-deposit/correspondents/${c.id}/suspend`, { revision: c.revision }, 'Correspondant suspendu.')}>Suspendre</button>}
          </div>}</td></tr>)}</tbody>
      </table></div>}
      <h3 className="c5-panel-title" style={{ marginTop: 18 }}>Proposer un correspondant</h3>
      <div className="c5-form">
        <label className="c5-field">Ville<input value={form.cityLabel} maxLength={80} placeholder="Daloa" onChange={e => setForm(f => ({ ...f, cityLabel: e.target.value }))} /></label>
        <label className="c5-field">Nom ou cabinet<input value={form.name} maxLength={160} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
        <label className="c5-field">Téléphone<input value={form.phone} maxLength={40} inputMode="tel" onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></label>
        <label className="c5-field">Note (facultatif)<input value={form.note} maxLength={500} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} /></label>
      </div>
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={Boolean(busy) || !form.cityLabel.trim() || !form.name.trim()} onClick={() => void post('new', '/v2/admin/regional-deposit/correspondents', form, 'Correspondant proposé.').then(ok => { if (ok) setForm({ cityLabel: '', name: '', phone: '', note: '' }); })}>Proposer</button></div>
      {msg && <p role="status">{msg}</p>}
    </>}
  </section>;
}
