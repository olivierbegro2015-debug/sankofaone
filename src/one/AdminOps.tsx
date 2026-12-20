// F09 OPERATIONS — « À faire » : one list of what needs a person (dossiers, documents, payments, appointments,
// sign-in anomalies), with owner, backup, deadline and history. Rules in opsQueue.ts; the server checks role and country.
import { useCallback, useEffect, useState } from 'react';
import { Clock, Download, History, UserPlus } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { SlideRow } from './SlideRow';
import { countryName } from './countries';
import { downloadCsv } from './downloadCsv';
import { CountrySearchSelect } from './CountrySearchSelect';
import { OPS_KINDS, OPS_KIND_LABEL, OPS_PAGE_SIZE, type OpsFilter, type OpsItem, type OpsKind } from './opsQueue';

type Item = OpsItem & { assigneeName: string | null; backupName: string | null; eligible: string[] };
type Person = { userId: string; name: string | null; open: number; late: number; backup: number };
type View = { total: number; page: number; pages: number; byKind: Record<OpsKind, number>; late: number; unassigned: number; truncated: boolean; me: string; items: Item[]; people: Person[]; team: { userId: string; name: string }[]; version: string };
type Hist = { assigneeName: string | null; backupName: string | null; byName: string | null; dueAt: string; note: string; createdAt: string };
const FILTER_KEY = 'sankofa.ops.filters';
const VIEWS: [NonNullable<OpsFilter['view']>, string][] = [['all', 'Tout'], ['mine', 'Mes tâches'], ['unassigned', 'Sans responsable'], ['late', 'En retard']];
const when = (v: string) => new Date(v).toLocaleString(appLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const inHours = (h: number) => { const d = new Date(Date.now() + h * 3600_000); d.setSeconds(0, 0); return d; };
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function AdminOps({ onOpen }: { onOpen: (item: { kind: OpsKind; key: string; tab: string }) => void }) {
  const [f, setF] = useState<OpsFilter>({ view: 'all', kind: null, country: null, page: 1 });
  const [ready, setReady] = useState(false);
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<{ key: string; mode: 'assign' | 'history' } | null>(null);
  // Filtres gardés d'une visite à l'autre (sur cet appareil).
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(FILTER_KEY) ?? 'null'); if (s && typeof s === 'object') setF({ view: s.view ?? 'all', kind: s.kind ?? null, country: s.country ?? null, page: 1 }); } catch { /* stockage indisponible */ } setReady(true); }, []);
  const load = useCallback(() => {
    setErr('');
    request<View>('/v2/admin/ops', { body: JSON.stringify(f), fresh: true }).then(setV).catch(e => setErr(e instanceof Error ? e.message : L('Liste indisponible.')));
  }, [f]);
  useEffect(() => { if (!ready) return; try { localStorage.setItem(FILTER_KEY, JSON.stringify({ view: f.view, kind: f.kind, country: f.country })); } catch { /* stockage indisponible */ } load(); }, [f, ready, load]);
  const set = (p: Partial<OpsFilter>) => setF(x => ({ ...x, ...p, page: p.page ?? 1 }));

  return <>
    <section className="c5-panel">
      <div className="c5-panel-head">
        <h2 className="c5-panel-title">{L('À faire')}</h2>
        <button type="button" className="c5-btn secondary small" onClick={() => void downloadCsv('ops').catch(e => setErr(e.message))}><Download size={14} />{L('Exporter en CSV')}</button>
      </div>
      <div className="ops-bar">
        <SlideRow className="ops-slide"><div className="bo-chips" role="group" aria-label={L('Vue')}>{VIEWS.map(([id, label]) => <button key={id} type="button" className={f.view === id ? 'on' : ''} aria-pressed={f.view === id} onClick={() => set({ view: id })}>{L(label)}{v && id === 'late' ? <b>{v.late}</b> : v && id === 'unassigned' ? <b>{v.unassigned}</b> : null}</button>)}</div></SlideRow>
        <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={f.country ?? ''} onChange={c => set({ country: c || null })} />
      </div>
      <SlideRow><div className="bo-chips" role="group" aria-label={L('Type')}>
        <button type="button" className={!f.kind ? 'on' : ''} aria-pressed={!f.kind} onClick={() => set({ kind: null })}>{L('Tous les types')}</button>
        {OPS_KINDS.map(k => <button key={k} type="button" className={f.kind === k ? 'on' : ''} aria-pressed={f.kind === k} onClick={() => set({ kind: k })}>{L(OPS_KIND_LABEL[k])}<b>{v?.byKind[k] ?? 0}</b></button>)}
      </div></SlideRow>
      {err && <p className="one-r-error" role="alert">{err}</p>}
      {!v && !err && <p className="c5-note">{L('Chargement…')}</p>}
      {v && v.truncated && <p className="one-r-error" role="status">{L('Liste incomplète : il y a trop d’éléments, seuls les plus récents sont montrés.')}</p>}
      {v && !v.items.length && <p className="c5-note">{L('Rien à traiter ici.')}</p>}
      {v && v.items.length > 0 && <ul className="ops-list">{v.items.map(i => <li key={i.key} className={i.late ? 'late' : ''}>
        <div className="ops-main">
          <span className="ops-kind">{L(OPS_KIND_LABEL[i.kind])}{i.country ? ` · ${countryName(i.country)}` : ''}</span>
          <button type="button" className="ops-title" onClick={() => onOpen(i)}>{i.title}</button>
          <span className="ops-reason">{L(i.reason)}</span>
          <span className="ops-meta"><Clock size={13} aria-hidden />{i.late ? L('En retard depuis le') : L('À traiter avant le')} {when(i.dueAt)}
            {' · '}{i.assigneeName ? `${L('Responsable')} : ${i.assigneeName}` : L('Sans responsable')}{i.backupName ? ` · ${L('Suppléant')} : ${i.backupName}` : ''}{i.assignee && !i.acked ? ` · ${L('Pas encore vu par le responsable')}` : ''}</span>
        </div>
        <div className="ops-actions">
          <button type="button" className="c5-btn secondary small" aria-expanded={open?.key === i.key && open.mode === 'assign'} onClick={() => setOpen(o => o?.key === i.key && o.mode === 'assign' ? null : { key: i.key, mode: 'assign' })}><UserPlus size={14} />{i.assignee ? L('Réattribuer') : L('Attribuer')}</button>
          {i.assignee === v.me && !i.acked && <button type="button" className="c5-btn small" onClick={() => { void request('/v2/admin/ops/ack', { method: 'POST', body: JSON.stringify({ key: i.key }) }).then(load, e => setErr(e instanceof Error ? e.message : L('Réessaie.'))); }}>{L('J’ai vu')}</button>}
          {i.history > 0 && <button type="button" className="c5-btn secondary small" aria-expanded={open?.key === i.key && open.mode === 'history'} onClick={() => setOpen(o => o?.key === i.key && o.mode === 'history' ? null : { key: i.key, mode: 'history' })}><History size={14} />{L('Historique')} ({i.history})</button>}
        </div>
        {open?.key === i.key && open.mode === 'assign' && <AssignForm item={i} team={v.team} me={v.me} onDone={() => { setOpen(null); load(); }} />}
        {open?.key === i.key && open.mode === 'history' && <HistoryList itemKey={i.key} />}
      </li>)}</ul>}
      {v && v.pages > 1 && <nav className="one-pager" aria-label={L('Pages de la liste')}>
        <button type="button" onClick={() => set({ page: v.page - 1 })} disabled={v.page <= 1}>{L('Précédent')}</button>
        <span aria-live="polite">{(v.page - 1) * OPS_PAGE_SIZE + 1}–{Math.min(v.total, v.page * OPS_PAGE_SIZE)} / {v.total}</span>
        <button type="button" onClick={() => set({ page: v.page + 1 })} disabled={v.page >= v.pages}>{L('Suivant')}</button>
      </nav>}
      {v && <p className="c5-note">{v.version}</p>}
    </section>
    {v && v.people.length > 0 && <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Charge par personne')}</h2>
      <table className="adb-table"><thead><tr><th>{L('Personne')}</th><th>{L('En charge')}</th><th>{L('En retard')}</th><th>{L('En suppléance')}</th></tr></thead>
        <tbody>{v.people.map(p => <tr key={p.userId}><td>{p.name}</td><td>{p.open}</td><td>{p.late}</td><td>{p.backup}</td></tr>)}</tbody></table>
    </section>}
  </>;
}

function AssignForm({ item, team, me, onDone }: { item: Item; team: View['team']; me: string; onDone: () => void }) {
  const people = team.filter(t => item.eligible.includes(t.userId));
  const [assignee, setAssignee] = useState(item.assignee ?? (item.eligible.includes(me) ? me : people[0]?.userId ?? ''));
  const [backup, setBackup] = useState(item.backup ?? '');
  const [due, setDue] = useState(localInput(Date.parse(item.dueAt) > Date.now() ? new Date(item.dueAt) : inHours(24)));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await request('/v2/admin/ops/assign', { method: 'POST', body: JSON.stringify({ key: item.key, assignee, backup: backup || null, dueAt: new Date(due).toISOString(), note }) }); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : L('Attribution impossible.')); }
    finally { setBusy(false); }
  };
  if (!people.length) return <p className="c5-note">{L('Personne dans l’équipe ne couvre ce pays.')}</p>;
  return <form className="ops-form" onSubmit={submit}>
    <label>{L('Responsable')}<select value={assignee} onChange={e => setAssignee(e.target.value)} required>{people.map(p => <option key={p.userId} value={p.userId}>{p.name}{p.userId === me ? ` (${L('moi')})` : ''}</option>)}</select></label>
    <label>{L('Suppléant')}<select value={backup} onChange={e => setBackup(e.target.value)}><option value="">{L('Aucun')}</option>{people.filter(p => p.userId !== assignee).map(p => <option key={p.userId} value={p.userId}>{p.name}</option>)}</select></label>
    <label>{L('À traiter avant le')}<input type="datetime-local" value={due} min={localInput(new Date())} onChange={e => setDue(e.target.value)} required /></label>
    <label className="wide">{L('Raison')}<input value={note} onChange={e => setNote(e.target.value)} minLength={3} maxLength={300} required placeholder={L('Ex. : vérifier la CNI avec le client')} /></label>
    {err && <p className="one-r-error wide" role="alert">{err}</p>}
    <button type="submit" className="c5-btn small" disabled={busy}>{busy ? L('Enregistrement…') : L('Enregistrer')}</button>
  </form>;
}

function HistoryList({ itemKey }: { itemKey: string }) {
  const [rows, setRows] = useState<Hist[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => { request<Hist[]>('/v2/admin/ops/history', { body: JSON.stringify({ key: itemKey }), fresh: true }).then(setRows).catch(e => setErr(e instanceof Error ? e.message : L('Historique indisponible.'))); }, [itemKey]);
  if (err) return <p className="one-r-error" role="alert">{err}</p>;
  if (!rows) return <p className="c5-note">{L('Chargement…')}</p>;
  return <ol className="ops-history">{rows.map((r, n) => <li key={n}><b>{when(r.createdAt)}</b> · {r.byName} → {r.assigneeName}{r.backupName ? ` (${L('suppléant')} : ${r.backupName})` : ''} · {L('avant le')} {when(r.dueAt)}<br /><span>{r.note}</span></li>)}</ol>;
}
