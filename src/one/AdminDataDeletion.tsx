// Back-office → Suppressions de données: requests from /data-deletion, identity check, deadline, journal.
import { useCallback, useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, LoaderCircle, RefreshCw, TriangleAlert } from 'lucide-react';
import { L } from './appI18n';
import { listDeletionRequests, actOnDeletionRequest } from './dataDeletionAdmin.functions';
import { CLOSED, IDENTITY_METHODS, METHOD_LABEL, STATUS_LABEL, daysLeft, type DelStatus, type IdentityMethod } from './dataDeletionRules';

type Data = Awaited<ReturnType<typeof listDeletionRequests>>;
const CH: Record<string, string> = { account: 'Compte', whatsapp: 'WhatsApp', djeli: 'Djeli', newsletter: 'Lettre' };
const fmt = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminDataDeletion() {
  const list = useServerFn(listDeletionRequests); const act = useServerFn(actOnDeletionRequest);
  const [open, setOpen] = useState(true); const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<Record<string, IdentityMethod>>({}); const [note, setNote] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    setBusy(true); setErr('');
    try { setData(await list({ data: { open, page } })); } catch (e) { setErr(e instanceof Error ? e.message : 'Lecture impossible.'); }
    finally { setBusy(false); }
  }, [list, open, page]);
  useEffect(() => { void load(); }, [load]);
  async function run(id: string, revision: number, action: 'verify_identity' | 'complete' | 'complete_with_retention' | 'reject_identity' | 'note') {
    setBusy(true); setErr('');
    try { await act({ data: { id, revision, action, ...(action === 'verify_identity' ? { method: method[id] ?? 'account_email' } : {}), ...(note[id] ? { note: note[id] } : {}) } }); setNote({ ...note, [id]: '' }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Action impossible.'); setBusy(false); }
  }
  return <section className="c5-panel">
    <div className="bo-chips" role="group" aria-label={L('Filtre')}>
      <button type="button" className={open ? 'on' : ''} onClick={() => { setOpen(true); setPage(1); }}>{L('À traiter')}</button>
      <button type="button" className={!open ? 'on' : ''} onClick={() => { setOpen(false); setPage(1); }}>{L('Toutes')}</button>
      <button type="button" className="c5-btn small secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={15} />{L('Actualiser')}</button>
    </div>
    <p className="c5-td-sub">{L('Ne supprime jamais avant d’avoir confirmé l’identité par l’e-mail ou le WhatsApp du compte. La suppression se fait ensuite depuis le compte de la personne ; les pièces comptables, paiements, documents signés et journaux restent archivés le temps légal.')}</p>
    {err && <div className="one-r-error" role="alert">{err}</div>}
    {!data ? (err ? <div className="bo-empty"><TriangleAlert size={28} /><button type="button" className="c5-btn small secondary" onClick={() => void load()}>{L('Réessayer')}</button></div> : <div className="bo-empty" role="status"><LoaderCircle size={28} className="one-r-spin" /><strong>{L('Chargement…')}</strong></div>)
    : !data.rows.length ? <div className="bo-empty"><CircleCheck size={28} /><strong>{L('Aucune demande')}</strong></div>
    : <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
      <thead><tr><th>{L('Demande')}</th><th>{L('Contact')}</th><th>{L('État et délai')}</th><th>{L('Action')}</th></tr></thead>
      <tbody>{data.rows.map(r => { const st = r.status as DelStatus; const closed = CLOSED.includes(st); const left = daysLeft(r.due_at); const ev = data.events.filter(e => e.request_id === r.id);
        return <tr key={r.id}>
          <td><strong>{r.reference}</strong><br />{r.full_name}<small className="c5-td-sub"><br />{fmt(r.created_at)} · {r.channels.map(c => CH[c] ?? c).join(', ')} · {r.lang.toUpperCase()}</small>{r.details && <small className="c5-td-sub"><br />« {r.details} »</small>}</td>
          <td>{r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}{r.email && r.whatsapp && <br />}{r.whatsapp}</td>
          <td><b>{L(STATUS_LABEL[st] ?? st)}</b>{r.identity_method && <small className="c5-td-sub"><br />{L(METHOD_LABEL[r.identity_method as IdentityMethod] ?? r.identity_method)}</small>}
            <small className="c5-td-sub"><br />{closed ? `${L('Clôturée le')} ${fmt(r.closed_at!)}` : left < 0 ? <b>{L('En retard de')} {-left} {L('j')}</b> : `${L('Échéance')} ${fmt(r.due_at)} (${left} ${L('j')})`}</small>
            {ev.length > 0 && <details><summary>{L('Journal')} ({ev.length})</summary><ul>{ev.map((e, i) => <li key={i}><small>{fmt(e.created_at)} · {e.action}{e.note ? ` — ${e.note}` : ''}</small></li>)}</ul></details>}</td>
          <td style={{ minWidth: 220 }}>
            {st === 'RECEIVED_IDENTITY_TO_VERIFY' && <><select className="c5-input" aria-label={L('Moyen de vérification')} value={method[r.id] ?? 'account_email'} onChange={e => setMethod({ ...method, [r.id]: e.target.value as IdentityMethod })}>{IDENTITY_METHODS.map(m => <option key={m} value={m}>{L(METHOD_LABEL[m])}</option>)}</select>
              <button type="button" className="c5-btn small" disabled={busy} onClick={() => void run(r.id, r.revision, 'verify_identity')}>{L('Identité vérifiée')}</button>{' '}
              <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void run(r.id, r.revision, 'reject_identity')}>{L('Identité non confirmée')}</button></>}
            {st === 'IDENTITY_VERIFIED' && <><button type="button" className="c5-btn small" disabled={busy} onClick={() => void run(r.id, r.revision, 'complete_with_retention')}>{L('Supprimé · archives légales gardées')}</button>{' '}
              <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void run(r.id, r.revision, 'complete')}>{L('Tout supprimé')}</button></>}
            <textarea className="c5-input" rows={2} maxLength={1000} aria-label={L('Note')} placeholder={L('Note (facultatif)')} value={note[r.id] ?? ''} onChange={e => setNote({ ...note, [r.id]: e.target.value })} />
            {!closed && <button type="button" className="c5-btn small secondary" disabled={busy || !note[r.id]} onClick={() => void run(r.id, r.revision, 'note')}>{L('Ajouter la note')}</button>}
            {closed && <button type="button" className="c5-btn small secondary" disabled={busy || !note[r.id]} onClick={() => void run(r.id, r.revision, 'note')}>{L('Ajouter la note')}</button>}
          </td></tr>; })}</tbody></table></div>}
    {data && data.total > data.size && <p><button type="button" className="c5-btn small secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button> {page} / {Math.ceil(data.total / data.size)} <button type="button" className="c5-btn small secondary" disabled={page * data.size >= data.total} onClick={() => setPage(page + 1)}>›</button></p>}
  </section>;
}
