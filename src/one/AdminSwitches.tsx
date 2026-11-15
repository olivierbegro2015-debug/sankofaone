// Lot A : interrupteurs serveur (administrateurs globaux). Couper une nouveauté ne supprime aucune donnée.
import { useCallback, useEffect, useState } from 'react';
import { Power } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';

type Switch = { key: string; label: string; off: string; enabled: boolean; note: string; updatedAt: string | null };
type Event = { key: string; enabled: boolean; note: string; createdAt: string };

export function AdminSwitches() {
  const [data, setData] = useState<{ switches: Switch[]; events: Event[] } | null>(null);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const load = useCallback(() => { request<{ switches: Switch[]; events: Event[] }>('/v2/admin/switches', { fresh: true }).then(r => { setError(''); setData(r); }).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  useEffect(load, [load]);
  async function flip(s: Switch) {
    const note = (notes[s.key] ?? '').trim();
    if (!note) { setError(L('Indique la raison du changement.')); return; }
    setBusy(s.key); setError('');
    try { await request(`/v2/admin/switches/${s.key}`, { method: 'POST', body: JSON.stringify({ enabled: !s.enabled, note }) }); setNotes(n => ({ ...n, [s.key]: '' })); load(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Changement impossible.')); }
    finally { setBusy(''); }
  }
  return <section className="c5-panel" aria-labelledby="switches-title">
    <h2 id="switches-title" className="c5-panel-title"><Power size={18} /> {L('Interrupteurs des nouveautés')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {!data && !error && <p className="c5-note">{L('Chargement…')}</p>}
    {data?.switches.map(s => <div key={s.key} className="c5-row" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
      <span><strong>{L(s.label)}</strong><small>{s.enabled ? L('Ouvert') : `${L('Coupé')} — ${L(s.off.replace(/^Coupé\s*:\s*/, ''))}`}{s.updatedAt ? ` · ${new Date(s.updatedAt).toLocaleString(appLocale())}` : ''}</small></span>
      <input aria-label={L('Raison du changement')} placeholder={L('Raison du changement')} value={notes[s.key] ?? ''} maxLength={300} onChange={e => setNotes(n => ({ ...n, [s.key]: e.target.value }))} />
      <button type="button" className={`c5-btn small ${s.enabled ? 'secondary' : ''}`} disabled={busy === s.key} onClick={() => void flip(s)}>{s.enabled ? L('Couper') : L('Ouvrir')}</button>
    </div>)}
    {data && data.events.length > 0 && <details><summary>{L('Derniers changements')}</summary><ul>{data.events.map((e, i) => <li key={i}>{new Date(e.createdAt).toLocaleString(appLocale())} · {e.key} · {e.enabled ? L('Ouvert') : L('Coupé')} · {e.note}</li>)}</ul></details>}
  </section>;
}
