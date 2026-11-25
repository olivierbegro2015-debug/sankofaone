// CDC 02 · IA-2 — Back-office : précontrôle d'un projet Word, décision humaine par proposition, version corrigée.
import { useCallback, useEffect, useState } from 'react';
import { Check, LoaderCircle, MessageSquare, Sparkles, X } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { request } from './api';
import type { DocumentItem } from './types';
import { BASIS_LABELS, DECISION_LABELS, SEVERITY_LABELS, type CorrectionItem, type Decision, type DecisionRow } from './docCorrections';

type Precheck = { id: string; documentId: string; documentVersion: number; createdAt: string; requestedByName: string; aiStatus: 'OK' | 'UNAVAILABLE' | 'BUDGET'; model: string | null; durationMs: number | null; items: CorrectionItem[]; decisions: DecisionRow[]; history: number; correction: { newDocumentIds: string[]; applied: number[]; skipped: number[]; appliedByName: string; createdAt: string } | null };
const when = (v: string) => new Date(v).toLocaleString(appLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const AI_STATUS: Record<Precheck['aiStatus'], string> = { OK: 'règles + propositions IA', UNAVAILABLE: 'règles seulement (IA indisponible)', BUDGET: 'règles seulement (limite quotidienne IA atteinte)' };

function ItemRow({ item, decision, locked, onDecide }: { item: CorrectionItem; decision: DecisionRow | undefined; locked: boolean; onDecide: (d: Decision, comment: string) => Promise<void> }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (d: Decision) => { setBusy(true); try { await onDecide(d, comment); setComment(''); } finally { setBusy(false); } };
  return <div role="listitem" className={`c5-fix c5-fix-${item.severity.toLowerCase()}`}>
    <div className="c5-fix-head">
      <span className={`c5-badge ${item.severity === 'CRITIQUE' ? 'warm' : ''}`}>{item.n} · {L(SEVERITY_LABELS[item.severity])}</span>
      <small className="c5-td-sub">{L(BASIS_LABELS[item.basis])} · {item.origin === 'RULE' ? L('règle automatique') : L('proposition IA')}{item.paragraph !== null ? ` · § ${item.paragraph + 1}` : ''}{item.owner === 'CLIENT' ? ` · ${L('à fournir par le client')}` : ''}</small>
    </div>
    <p>{item.issue}</p>
    {item.excerpt && <p className="c5-fix-diff">{item.proposal === null ? <q>{item.excerpt}</q> : <><del>{item.excerpt}</del> → <ins>{item.proposal || L('(supprimé)')}</ins></>}</p>}
    {decision && <small className={decision.decision === 'ACCEPTED' ? 'c5-review-ok' : 'c5-td-sub'}>{L(DECISION_LABELS[decision.decision])} · {decision.decided_by_name} · {when(decision.created_at)} · « {decision.comment} »</small>}
    {!locked && <div className="c5-fix-actions">
      <input value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} placeholder={L('Motif de ta décision')} aria-label={`${L('Motif de ta décision')} ${item.n}`} />
      <button type="button" className="c5-btn small" disabled={busy || comment.trim().length < 3 || item.proposal === null} onClick={() => void go('ACCEPTED')}><Check size={14} />{L('Accepter')}</button>
      <button type="button" className="c5-btn small secondary" disabled={busy || comment.trim().length < 3} onClick={() => void go('REJECTED')}><X size={14} />{L('Écarter')}</button>
      <button type="button" className="c5-btn small secondary" disabled={busy || comment.trim().length < 3} onClick={() => void go('ASK_CLIENT')}><MessageSquare size={14} />{L('Demander au client')}</button>
    </div>}
  </div>;
}

export function DocCorrections({ recordId, doc, canApply, onDone }: { recordId: string; doc: DocumentItem; canApply: boolean; onDone: () => void }) {
  const [list, setList] = useState<Precheck[] | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(() => request<{ prechecks: Precheck[] }>(`/v2/admin/formalization-documents/${recordId}/prechecks`).then(r => setList(r.prechecks.filter(p => p.documentId === doc.id))).catch(e => setError((e as Error).message)), [recordId, doc.id]);
  useEffect(() => { void load(); }, [load]);
  const pc = list?.[0];
  const run = async () => {
    setBusy('run'); setError(''); setNotice('');
    try { const r = await request<{ items: number; aiStatus: string }>(`/v2/admin/formalization-documents/${recordId}/precheck`, { method: 'POST', body: JSON.stringify({ documentId: doc.id }) }); await load(); setNotice(`${r.items} ${L('points relevés')}.`); }
    catch (e) { setError((e as Error).message); } finally { setBusy(''); }
  };
  const decide = async (item: number, decision: Decision, comment: string) => {
    setError('');
    if (!pc) return;
    try { await request(`/v2/admin/formalization-documents/${recordId}/precheck/${pc.id}/decide`, { method: 'POST', body: JSON.stringify({ item, decision, comment }) }); await load(); }
    catch (e) { setError((e as Error).message); }
  };
  const apply = async () => {
    if (!pc) return;
    if (!confirm(L('Créer une nouvelle version Word et PDF avec les seules propositions acceptées ? La version actuelle reste conservée.'))) return;
    setBusy('apply'); setError(''); setNotice('');
    try { const r = await request<{ applied: number[]; skipped: number[] }>(`/v2/admin/formalization-documents/${recordId}/precheck/${pc.id}/apply`, { method: 'POST', body: JSON.stringify({ confirm: true }) }); setNotice(`${L('Version corrigée créée')} : ${r.applied.length} ${L('corrections appliquées')}${r.skipped.length ? ` · ${r.skipped.length} ${L('ignorées (texte introuvable)')}` : ''}. ${L('Elle doit être relue par une autre personne.')}`); await load(); onDone(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(''); }
  };
  const latest = new Map((pc?.decisions ?? []).map(d => [d.item_n, d]));
  const accepted = pc ? pc.items.filter(i => latest.get(i.n)?.decision === 'ACCEPTED' && i.proposal !== null).length : 0;
  const pending = pc ? pc.items.filter(i => !latest.has(i.n)).length : 0;
  const stale = pc && pc.documentVersion !== doc.version;
  return <div className="c5-act-review c5-fixes" aria-label={L('Contrôle IA du document')}>
    <div className="c5-actions">
      <button type="button" className="c5-btn small" disabled={Boolean(busy)} onClick={() => void run()}>{busy === 'run' ? <LoaderCircle size={14} className="one-r-spin" /> : <Sparkles size={14} />}{pc ? L('Relancer le précontrôle') : L('Lancer le précontrôle')}</button>
      {pc && !pc.correction && canApply && <button type="button" className="c5-btn small secondary" disabled={Boolean(busy) || !accepted} onClick={() => void apply()}>{busy === 'apply' ? <LoaderCircle size={14} className="one-r-spin" /> : <Check size={14} />}{L('Créer la version corrigée')} ({accepted})</button>}
    </div>
    <small className="c5-td-sub">{L('L’IA propose, une personne habilitée décide chaque point ; aucune approbation automatique.')}</small>
    {error && <p role="alert" className="one-r-error">{error}</p>}
    {notice && <p role="status" className="one-r-success">{notice}</p>}
    {!list ? <p className="c5-td-sub"><LoaderCircle size={14} className="one-r-spin" /> {L('Chargement…')}</p>
      : !pc ? <p className="c5-td-sub">{L('Aucun précontrôle pour cette version.')}</p>
      : <>
        <p className="c5-td-sub">{when(pc.createdAt)} · {pc.requestedByName} · {L(AI_STATUS[pc.aiStatus])} · v{pc.documentVersion} · {pc.items.length} {L('points')} · {pending} {L('sans décision')}{stale ? ` · ${L('porte sur une version antérieure')}` : ''}</p>
        {pc.correction && <p className="c5-review-ok">{L('Version corrigée créée par')} {pc.correction.appliedByName} · {when(pc.correction.createdAt)} · {L('corrections')} {pc.correction.applied.join(', ')}{pc.correction.skipped.length ? ` · ${L('ignorées')} ${pc.correction.skipped.join(', ')}` : ''}</p>}
        {pc.items.length ? <div role="list" className="c5-fix-list">{pc.items.map(i => <ItemRow key={i.n} item={i} decision={latest.get(i.n)} locked={Boolean(pc.correction)} onDecide={(d, c) => decide(i.n, d, c)} />)}</div> : <p className="c5-td-sub">{L('Aucun écart relevé par les règles et l’IA. Une relecture humaine reste nécessaire.')}</p>}
      </>}
  </div>;
}
