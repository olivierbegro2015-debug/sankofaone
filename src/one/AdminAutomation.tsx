import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Bot, CircleCheck, FileSearch, LoaderCircle, Play, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { request } from './api';
import { Button } from '@/components/ui/button';
import { CountryFlag } from './v5/Shell';
import { countryName } from './countries';
import './partnerSpace.css';

type State = { id: string; paused_reason: string | null; paused_at: string | null; last_run_at: string | null; last_result: Record<string, unknown> };
type Finding = { level: 'WARN' | 'ALERT'; key: string; label: string; detail: string };
type Report = { id: string; level: 'OK' | 'WARN' | 'ALERT'; findings: Finding[]; rules_version: string; created_at: string };
type Spot = { id: string; businessId: string; businessName: string; country: string; title: string; reference: string; date: string; note: string; recordedAt: string };
export type Doubtful = { id: string; businessId: string; businessName: string; country: string; isTest: boolean; title: string; status: string; reference: string; scannedAt: string; reasons: string[] };
export type AutomationData = { states: State[]; reports: Report[]; spotChecks: Spot[]; autoRecorded: number; doubtful?: Doubtful[] };

const JOBS: Record<string, { label: string; every: string; manual?: false }> = {
  daily: { label: 'Tâche quotidienne (calendrier fiscal, suivis, purge, paiements)', every: 'chaque jour', manual: false },
  proof_scan: { label: 'Lecture automatique des preuves officielles', every: 'toutes les 10 minutes' },
  reminders: { label: 'Relances clients', every: 'chaque jour à 9 h 17 (UTC)' },
  security_check: { label: 'Contrôle de sécurité', every: 'chaque jour à 3 h 41 (UTC)' },
};
const LEVEL: Record<Report['level'], string> = { OK: 'Aucun point', WARN: 'À surveiller', ALERT: 'Alerte' };
const when = (d: string | null) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const KEYS: Record<string, string> = { scanned: 'pièces lues', recorded: 'enregistrées', toTeam: 'à l’équipe', errors: 'erreurs', outcome: 'résultat', failedSteps: 'étapes en échec', checked: 'dossiers vus', sent: 'relances envoyées', level: 'niveau', findings: 'points', skipped: 'ignoré', error: 'erreur' };
const summary = (r: Record<string, unknown>) => Object.entries(r ?? {}).filter(([k, v]) => KEYS[k] && (typeof v === 'number' || typeof v === 'string')).map(([k, v]) => `${KEYS[k]} : ${k === 'level' ? LEVEL[v as Report['level']] ?? v : v}`).join(' · ') || '—';

/** Back-office supervision of every automatic task: status, last result, security reports, proof re-checks and doubtful proofs. */
export function AdminAutomation({ onOpenDossier }: { onOpenDossier?: (recordId: string) => void } = {}) {
  const [data, setData] = useState<AutomationData | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const load = useCallback(() => { request<AutomationData>('/v2/admin/automation').then(setData).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.')); }, []);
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
  const doubtful = data.doubtful ?? [];
  return <div className="au">
    <div className="au-stats">
      <div><CircleCheck size={18} /><strong>{data.autoRecorded}</strong><span>Preuves enregistrées automatiquement</span></div>
      <div className={data.spotChecks.length ? 'hot' : ''}><BadgeCheck size={18} /><strong>{data.spotChecks.length}</strong><span>À revérifier par l’équipe</span></div>
      <div className={doubtful.length ? 'hot' : ''}><TriangleAlert size={18} /><strong>{doubtful.length}</strong><span>Pièces douteuses</span></div>
      <div className={last?.level === 'ALERT' ? 'hot' : ''}>{last?.level === 'ALERT' ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}<strong>{last ? LEVEL[last.level] : '—'}</strong><span>Sécurité</span></div>
    </div>

    <section className="au-card">
      <h3><BadgeCheck size={20} /> Preuves à revérifier ({data.spotChecks.length})</h3>
      <p className="au-note au-lead">Chaque preuve enregistrée automatiquement est revérifiée par l’équipe.</p>
      {data.spotChecks.length ? <ul className="au-spots">{data.spotChecks.map(s => <li key={s.id}>
        <div><strong>{s.businessName} · {countryName(s.country)}</strong><small>{s.reference} du {s.date} · enregistrée {when(s.recordedAt)}</small><small>{s.note}</small></div>
        <input aria-label="Compte rendu du contrôle" placeholder="Compte rendu (ex. vérifié sur le registre)" value={notes[s.id] ?? ''} onChange={e => setNotes({ ...notes, [s.id]: e.target.value })} maxLength={2000} />
        <Button size="sm" disabled={Boolean(busy) || (notes[s.id] ?? '').trim().length < 3} onClick={() => void spotCheck(s)}>{busy === s.id ? <LoaderCircle className="one-r-spin" size={15} /> : <CircleCheck size={15} />}Vérifiée</Button>
      </li>)}</ul> : <p className="au-empty"><CircleCheck size={16} /> Tout est revérifié.</p>}
    </section>

    <section className="au-card">
      <h3><TriangleAlert size={20} /> Pièces douteuses gardées pour l’équipe ({doubtful.length})</h3>
      {doubtful.length ? <ul className="au-doubts">{doubtful.map(d => <li key={d.id}>
        <div className="au-doubt-head"><CountryFlag code={d.country} className="c5-flag-sm" /><strong>{d.businessName}</strong>{d.isTest && <span className="c5-badge warm">Test</span>}<small>{d.reference || 'Numéro illisible'} · lue {when(d.scannedAt)}</small></div>
        <ul className="au-reasons">{d.reasons.map(r => <li key={r}>{r}</li>)}</ul>
        {onOpenDossier && <Button size="sm" variant="outline" onClick={() => onOpenDossier(d.id)}><FileSearch size={15} />Ouvrir le dossier</Button>}
      </li>)}</ul> : <p className="au-empty"><CircleCheck size={16} /> Aucune pièce douteuse.</p>}
    </section>

    <section className="au-card">
      <h3><Bot size={20} /> Tâches automatiques</h3>
      <ul className="au-jobs">{Object.entries(JOBS).map(([id, j]) => { const st = data.states.find(s => s.id === id); return <li key={id} className={st?.paused_reason ? 'paused' : ''}>
        <div><strong>{j.label}</strong><small>{j.every} · dernier passage {when(st?.last_run_at ?? null)}</small><small>{st?.paused_reason ? `En pause : ${st.paused_reason}` : summary(st?.last_result ?? {})}</small></div>
        {j.manual !== false && <Button size="sm" variant={st?.paused_reason ? 'default' : 'outline'} disabled={Boolean(busy)} onClick={() => void run(id)}>{busy === id ? <LoaderCircle className="one-r-spin" size={15} /> : <Play size={15} />}{st?.paused_reason ? 'Reprendre' : 'Lancer'}</Button>}
      </li>; })}</ul>
    </section>

    <section className="au-card">
      <h3>{last?.level === 'ALERT' ? <ShieldAlert size={20} /> : <ShieldCheck size={20} />} Contrôle de sécurité</h3>
      {last ? <>
        <p className={`au-level au-${last.level.toLowerCase()}`}>{LEVEL[last.level]} · {when(last.created_at)}</p>
        {last.findings.length ? <ul className="au-findings">{last.findings.map((f, i) => <li key={i} className={f.level === 'ALERT' ? 'alert' : ''}><strong>{f.label}</strong><small>{f.detail}</small></li>)}</ul> : <p className="au-note">Protection par ligne active partout, aucun droit ouvert aux visiteurs, aucun fichier public.</p>}
        <p className="au-note">Historique : {data.reports.map(r => `${when(r.created_at)} ${LEVEL[r.level]}`).join(' · ')}</p>
      </> : <p className="au-note">Aucun rapport pour l’instant.</p>}
    </section>
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}
