// Recensements gardés sur le téléphone (mode agent hors connexion) : envoi manuel, sans double création.
import { useCallback, useEffect, useState } from 'react';
import { Check, CloudUpload, Lock, Pencil, Trash2 } from 'lucide-react';
import { request, ApiRequestError } from '../api';
import { L } from '../appI18n';
import { C5Head } from '../v5/Shell';
import { deleteCensusDraft, listCensusDrafts, lockVault, sendCensusDrafts } from '../offlineVault';
import { CENSUS_DRAFT_LABELS, draftName, type CensusDraft, type CensusSendResult } from './offlineCensus';
import { flowLabel } from './flow';
import { DeskVaultGate } from './DeskVaultGate';
import { day, errorText, type CensusCreateResult } from './types';

/** Envoi au moteur sous la même forme qu'en ligne ; les erreurs deviennent un résultat (aucune exception perdue). */
export async function sendCensus(body: unknown): Promise<CensusSendResult> {
  try { return { ok: true, result: await request<CensusCreateResult>('/v2/desk/census', { method: 'POST', body: JSON.stringify(body) }) }; }
  catch (e) { return e instanceof ApiRequestError ? { ok: false, status: e.status, code: e.code, message: e.message } : { ok: false }; }
}

export function DeskOfflineDrafts({ userId, deskKey, onResume, onOpen }: { userId: string; deskKey: string; onResume: (d: CensusDraft) => void; onOpen: (id: string) => void }) {
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Recensements gardés sur ce téléphone')} sub={L('Chiffrés sur ce téléphone, pas encore enregistrés au guichet')} />
    <section className="c5-panel" style={{ display: 'grid', gap: 12 }}>
      <DeskVaultGate userId={userId}><Drafts userId={userId} deskKey={deskKey} onResume={onResume} onOpen={onOpen} /></DeskVaultGate>
    </section>
  </>;
}

function Drafts({ userId, deskKey, onResume, onOpen }: { userId: string; deskKey: string; onResume: (d: CensusDraft) => void; onOpen: (id: string) => void }) {
  const [drafts, setDrafts] = useState<CensusDraft[] | null>(null);
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ id: string; reference: string; name: string }[]>([]);
  const [removing, setRemoving] = useState('');
  const load = useCallback(() => { listCensusDrafts(userId).then(setDrafts).catch(e => { setDrafts([]); setError(errorText(e, L('Lecture impossible.'))); }); }, [userId]);
  useEffect(() => {
    load();
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [load]);
  async function send(only?: string) {
    setBusy(true); setError('');
    try {
      const r = await sendCensusDrafts(userId, deskKey, sendCensus, only ? { only, confirmNotDuplicate: true } : {});
      if (r.busy) setError(L('Un envoi est déjà en cours dans un autre onglet.'));
      else if (r.stopped) setError(L(r.stopped));
      if (r.created.length) setSent(p => [...r.created, ...p]);
    } catch (e) { setError(errorText(e, L('Envoi impossible.'))); }
    finally { setBusy(false); load(); }
  }
  async function remove(id: string) {
    if (removing !== id) { setRemoving(id); return; }
    setRemoving('');
    try { await deleteCensusDraft(userId, id); } catch (e) { setError(errorText(e, L('Suppression impossible.'))); }
    load();
  }
  if (!drafts) return null;
  const mine = drafts.filter(d => d.deskKey === deskKey), other = drafts.filter(d => d.deskKey !== deskKey);
  return <div style={{ display: 'grid', gap: 12 }}>
    {sent.length > 0 && <ul className="gd-docs" role="status">{sent.map(s => <li key={s.id}><span className="gd-ok"><Check size={15} />{s.reference} · {s.name}</span><button type="button" className="c5-btn secondary small" onClick={() => onOpen(s.id)}>{L('Ouvrir')}</button></li>)}</ul>}
    {mine.length === 0 && other.length === 0 && <p className="gd-note">{L('Aucun recensement gardé sur ce téléphone.')}</p>}
    {mine.length > 0 && <div className="c5-actions">
      <button type="button" className="c5-btn" disabled={busy || !online} onClick={() => void send()}><CloudUpload size={16} />{busy ? L('Envoi…') : `${L('Tout envoyer')} (${mine.filter(d => d.state === 'QUEUED' || d.state === 'UNKNOWN_RESULT').length})`}</button>
      {!online && <span className="gd-note">{L('Pas de réseau pour le moment.')}</span>}
    </div>}
    {error && <p role="alert" className="gd-error">{error}</p>}
    <ul className="gd-list">{mine.map(d => <li key={d.id} className="gd-item" style={{ display: 'grid', gap: 8 }}>
      <div><strong>{draftName(d)}</strong><small>{d.a.commune} · {d.b.trade} · {L('gardé le')} {day(d.savedAt)} · {L(CENSUS_DRAFT_LABELS[d.state])}{d.message ? ` · ${d.message}` : ''}</small></div>
      {d.state === 'DUPLICATES' && d.duplicates?.length ? <div style={{ display: 'grid', gap: 6 }}>
        <ul className="gd-docs">{d.duplicates.map(x => x.hidden ? <li key="hidden"><span>{L('Doublon possible hors de ton périmètre : vois avec ton superviseur.')}</span></li> : <li key={x.id}><span>{x.reference} · {x.name} · {x.commune} · {L(flowLabel(x.status))} · {x.reasons.map(r => L(r === 'PHONE' ? 'même téléphone' : 'nom proche, même commune')).join(', ')}</span><button type="button" className="c5-btn secondary small" onClick={() => onOpen(x.id)}>{L('Ouvrir')}</button></li>)}</ul>
        <div className="c5-actions"><button type="button" className="c5-btn small" disabled={busy || !online} onClick={() => void send(d.id)}>{L('Ce n’est pas la même personne : enregistrer')}</button></div>
      </div> : null}
      <span className="c5-actions">
        <button type="button" className="c5-btn secondary small" onClick={() => onResume(d)}><Pencil size={14} />{L('Reprendre')}</button>
        <button type="button" className="c5-btn secondary small" onClick={() => void remove(d.id)}><Trash2 size={14} />{L(removing === d.id ? 'Confirmer : supprimer du téléphone' : 'Supprimer')}</button>
      </span>
    </li>)}</ul>
    {other.length > 0 && <section style={{ display: 'grid', gap: 6 }}>
      <p className="gd-note">{other.length} {L('recensement(s) gardé(s) pour un autre guichet : ils ne peuvent pas être envoyés ici.')}</p>
      <ul className="gd-list">{other.map(d => <li key={d.id} className="gd-item"><div><strong>{draftName(d)}</strong><small>{d.a.commune} · {day(d.savedAt)}</small></div><button type="button" className="c5-btn secondary small" onClick={() => void remove(d.id)}><Trash2 size={14} />{L(removing === d.id ? 'Confirmer : supprimer du téléphone' : 'Supprimer')}</button></li>)}</ul>
    </section>}
    <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={lockVault}><Lock size={14} />{L('Verrouiller')}</button></div>
  </div>;
}
