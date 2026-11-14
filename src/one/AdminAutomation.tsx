import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, LoaderCircle, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { request } from './api';
import { Button } from '@/components/ui/button';
import './partnerSpace.css';

type State = { id: string; paused_reason: string | null; paused_at: string | null; last_run_at: string | null; last_result: Record<string, unknown> };
type Finding = { level: 'WARN' | 'ALERT'; key: string; label: string; detail: string };
type Report = { id: string; level: 'OK' | 'WARN' | 'ALERT'; findings: Finding[]; rules_version: string; created_at: string };
type Spot = { id: string; businessId: string; businessName: string; country: string; title: string; reference: string; date: string; note: string; recordedAt: string };
type Data = { states: State[]; reports: Report[]; spotChecks: Spot[]; autoRecorded: number };

const JOBS: Record<string, { label: string; every: string }> = {
  proof_scan: { label: 'Lecture automatique des preuves officielles', every: 'toutes les 10 minutes' },
  reminders: { label: 'Relances clients', every: 'chaque jour à 9 h 17 (UTC)' },
  security_check: { label: 'Contrôle de sécurité', every: 'chaque jour à 3 h 41 (UTC)' },
};
const LEVEL: Record<Report['level'], string> = { OK: 'Aucun point', WARN: 'À surveiller', ALERT: 'Alerte' };
const when = (d: string | null) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const KEYS: Record<string, string> = { scanned: 'pièces lues', recorded: 'enregistrées', toTeam: 'à l’équipe', errors: 'erreurs', checked: 'dossiers vus', sent: 'relances envoyées', level: 'niveau', findings: 'points', skipped: 'ignoré', error: 'erreur' };
const summary = (r: Record<string, unknown>) => Object.entries(r ?? {}).filter(([k, v]) => KEYS[k] && (typeof v === 'number' || typeof v === 'string')).map(([k, v]) => `${KEYS[k]} : ${k === 'level' ? LEVEL[v as Report['level']] ?? v : v}`).join(' · ') || '—';

/** Back-office supervision of every automatic task: status, last result, security reports, random proof checks. */
export function AdminAutomation() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const load = useCallback(() => { request<Data>('/v2/admin/automation').then(setData).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.')); }, []);
  useEffect(load, [load]);
  async function run(job: string) {
    setBusy(job); setError('');
    try { await request('/v2/admin/automation/run', { method: 'POST', body: JSON.stringify({ job, resume: true }) }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Lancement impossible.'); }
    finally { setBusy(''); }
  }
  async function spotCheck(s: Spot) {
    setBusy(s.id); setError('');
    try { await request('/v2/admin/proof-spot-check', { method: 'POST', body: JSON.stringify({ businessId: s.businessId, id: s.id, note: notes[s.id] ?? '' }) }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); }
    finally { setBusy(''); }
  }
  if (!data) return error ? <p role="alert" className="one-r-error">{error}</p> : <p><LoaderCircle className="one-r-spin" size={18} /> Chargement…</p>;
  const last = data.reports[0];
  return <div className="au">
    <section className="au-card">
      <h3>Tâches automatiques</h3>
      <ul className="au-jobs">{Object.entries(JOBS).map(([id, j]) => { const st = data.states.find(s => s.id === id); return <li key={id}>
        <div><strong>{j.label}</strong><small>{j.every} · dernier passage {when(st?.last_run_at ?? null)}</small><small>{st?.paused_reason ? `En pause : ${st.paused_reason}` : summary(st?.last_result ?? {})}</small></div>
        <Button size="sm" variant={st?.paused_reason ? 'default' : 'outline'} disabled={Boolean(busy)} onClick={() => void run(id)}>{busy === id ? <LoaderCircle className="one-r-spin" size={15} /> : <Play size={15} />}{st?.paused_reason ? 'Reprendre' : 'Lancer'}</Button>
      </li>; })}</ul>
      <p className="au-note">{data.autoRecorded} preuve(s) enregistrée(s) automatiquement après lecture et contrôle. Toute pièce douteuse reste dans la file des dossiers pour l’équipe.</p>
    </section>
    <section className="au-card">
      <h3>{last?.level === 'ALERT' ? <ShieldAlert size={20} /> : <ShieldCheck size={20} />} Contrôle de sécurité</h3>
      {last ? <>
        <p className={`au-level au-${last.level.toLowerCase()}`}>{LEVEL[last.level]} · {when(last.created_at)}</p>
        {last.findings.length ? <ul className="au-findings">{last.findings.map((f, i) => <li key={i} className={f.level === 'ALERT' ? 'alert' : ''}><strong>{f.label}</strong><small>{f.detail}</small></li>)}</ul> : <p className="au-note">Protection par ligne active partout, aucun droit ouvert aux visiteurs, aucun fichier public.</p>}
        <p className="au-note">Historique : {data.reports.map(r => `${when(r.created_at)} ${LEVEL[r.level]}`).join(' · ')}</p>
      </> : <p className="au-note">Aucun rapport pour l’instant.</p>}
    </section>
    <section className="au-card">
      <h3><BadgeCheck size={20} /> Contrôles aléatoires des preuves ({data.spotChecks.length})</h3>
      {data.spotChecks.length ? <ul className="au-spots">{data.spotChecks.map(s => <li key={s.id}>
        <div><strong>{s.businessName} · {s.country}</strong><small>{s.reference} du {s.date} · enregistrée {when(s.recordedAt)}</small><small>{s.note}</small></div>
        <input aria-label="Compte rendu du contrôle" placeholder="Compte rendu (ex. vérifié sur le registre)" value={notes[s.id] ?? ''} onChange={e => setNotes({ ...notes, [s.id]: e.target.value })} maxLength={2000} />
        <Button size="sm" disabled={Boolean(busy) || (notes[s.id] ?? '').trim().length < 3} onClick={() => void spotCheck(s)}>Contrôlé</Button>
      </li>)}</ul> : <p className="au-note">Aucun contrôle en attente.</p>}
    </section>
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}
