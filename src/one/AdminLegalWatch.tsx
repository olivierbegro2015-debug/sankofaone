import { useCallback, useEffect, useState } from 'react';
import { SlideRow } from './SlideRow';
import { LoaderCircle, Play, Radar } from 'lucide-react';
import { request } from './api';
import { scopeName, watchScopes } from './legalWatch';
import { Button } from '@/components/ui/button';
import './auxiliary.css';

type Item = { id: string; country: string; url: string; host: string; found_title: string; status: string; title: string | null; summary: Record<string, string>; category: string | null; legal_forms: string[]; confidence: number | null; decision_reason: string | null; error_code: string | null; recipients: number; sent_at: string | null; created_at: string };
type Data = { items: Item[]; state: { paused_reason: string | null; last_run_at: string | null; last_result: Record<string, unknown> } | null; countries: { country: string; last_collected_at: string | null; last_found: number; last_error: string | null }[]; global: boolean };
const STATUS: Record<string, string> = { COLLECTED: 'En file pour l’IA', PROCESSING: 'Lecture par l’IA', IGNORED: 'Écarté par l’IA', TO_SEND: 'Envoi en cours', SENT: 'Envoyé', FAILED: 'Échec de lecture' };
const when = (d: string | null) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

/** Back-office supervision of the automatic watch: nothing to approve, every AI decision is visible with its reason. */
export function AdminLegalWatch() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');
  const load = useCallback(() => { request<Data>('/v2/admin/legal-watch').then(setData).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.')); }, []);
  useEffect(load, [load]);
  async function run() {
    setBusy(true); setError('');
    try { await request('/v2/admin/legal-watch/run', { method: 'POST', body: JSON.stringify({ resume: true }) }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Lancement impossible.'); }
    finally { setBusy(false); }
  }
  const items = (data?.items ?? []).filter(i => filter === 'ALL' || i.status === filter);
  const covered = data?.countries.filter(c => c.last_collected_at).length ?? 0;
  const count = (s: string) => data?.items.filter(i => i.status === s).length ?? 0;
  return <section className="one-panel lw-box" aria-labelledby="lw-admin">
    <h3 id="lw-admin"><Radar size={18} aria-hidden /> Veille juridique et fiscale automatique</h3>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {!data ? <p>Chargement…</p> : <>
      <div className="lw-stats">
        <span><b>{covered}</b> / {watchScopes().length} pays et OHADA lus</span>
        <span><b>{count('SENT')}</b> envoyés</span><span><b>{count('IGNORED')}</b> écartés</span><span><b>{count('COLLECTED') + count('PROCESSING') + count('TO_SEND')}</b> en cours</span>
        <span>Dernier passage : {when(data.state?.last_run_at ?? null)}</span>
      </div>
      {data.state?.paused_reason && <p role="alert" className="pv-error">Veille en pause : {data.state.paused_reason}</p>}
      {data.global && <Button size="sm" onClick={run} disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={16} aria-hidden /> : <Play size={16} aria-hidden />} {data.state?.paused_reason ? 'Reprendre la veille' : 'Lancer un passage maintenant'}</Button>}
      <SlideRow><div className="c5-auth-tabs" role="tablist" aria-label="Filtrer">{['ALL', 'SENT', 'IGNORED', 'COLLECTED', 'FAILED'].map(s => <button key={s} role="tab" aria-selected={filter === s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>{s === 'ALL' ? 'Tout' : STATUS[s]}</button>)}</div></SlideRow>
      {items.length === 0 ? <p>Rien à afficher pour l’instant.</p> :
        <ul className="lw-list">{items.map(i => <li key={i.id} className="lw-item">
          <div className="lw-meta"><span className={`lw-tag lw-${i.status.toLowerCase()}`}>{STATUS[i.status] ?? i.status}</span><small>{scopeName(i.country)} · {i.host} · {when(i.created_at)}{i.confidence != null ? ` · confiance ${Math.round(Number(i.confidence) * 100)} %` : ''}{i.status === 'SENT' ? ` · ${i.recipients} destinataire(s)` : ''}</small></div>
          <strong>{i.title || i.found_title}</strong>
          {i.summary?.['fr'] && <p>{i.summary['fr']}</p>}
          {(i.decision_reason || i.error_code) && <small>Décision de l’IA : {i.decision_reason ?? i.error_code}{i.legal_forms?.length ? ` · formes : ${i.legal_forms.join(', ')}` : ''}</small>}
          <a href={i.url} target="_blank" rel="noopener noreferrer">Source officielle</a>
        </li>)}</ul>}
    </>}
  </section>;
}
