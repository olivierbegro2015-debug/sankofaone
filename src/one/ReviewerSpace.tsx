// Lot B : espace « Relecture » du second relecteur (règles et projets de documents de ses pays seulement).
import { useCallback, useEffect, useState } from 'react';
import { Download, FileCheck2 } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { approvalStatus, type DocumentReview } from './dossierDocuments';
import { REVIEWER_RIGHT_LABEL, type ReviewerRight } from './regulatoryRules';
import { RulesPanel } from './RulesPanel';
import { ActTemplatesReview } from './ActTemplatesReview';
import './corporate.css';
import { saveBlob } from './adminFiles';
import type { DocumentItem } from './types';
import './rules.css';

type Item = { id: string; title: string; updatedAt: string; businessName: string; country: string; legalForm: string; generated: number };
type Detail = { item: { id: string; title: string; businessName: string; country: string }; documents: DocumentItem[]; reviews: DocumentReview[]; producerKnown?: string[] };

function ReviewerDocs() {
  const [list, setList] = useState<Item[] | null>(null);
  const [open, setOpen] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => request<{ items: Item[] }>('/v2/review/documents', { fresh: true }).then(r => { setList(r.items); setError(''); }).catch(e => setError((e as Error).message)), []);
  useEffect(() => { void load(); }, [load]);
  const show = (id: string) => request<Detail>(`/v2/review/documents/${id}`, { fresh: true }).then(setOpen).catch(e => setError((e as Error).message));
  const download = async (d: DocumentItem) => {
    if (!open) return;
    try { const f = await request<{ contentBase64: string; mimeType: string; name: string }>(`/v2/review/documents/${open.item.id}/file/${d.id}`); saveBlob(new Blob([Uint8Array.from(atob(f.contentBase64), c => c.charCodeAt(0))], { type: f.mimeType }), f.name); }
    catch (e) { setError((e as Error).message); }
  };
  const decide = async (d: DocumentItem, decision: 'APPROVED_INTERNAL' | 'CHANGES_REQUESTED') => {
    if (!open) return;
    setBusy(true); setError('');
    try { await request(`/v2/review/documents/${open.item.id}/review`, { method: 'POST', body: JSON.stringify({ documentId: d.id, decision, comment }) }); setComment(''); await show(open.item.id); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <section className="c5-panel" aria-labelledby="rvd-title">
    <h2 className="c5-panel-title" id="rvd-title"><FileCheck2 size={18} /> {L('Documents à relire')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {!open && list && !list.length && <p className="c5-td-sub">{L('Aucun dossier en relecture dans tes pays.')}</p>}
    {!open && list && <div className="c5-rows">{list.map(i => <button key={i.id} type="button" className="c5-row c5-row-btn" onClick={() => void show(i.id)}><span>{i.businessName} · {i.title}<small>{i.country} · {i.legalForm} · {i.generated} {L('projets')} · {new Date(i.updatedAt).toLocaleDateString(appLocale())}</small></span></button>)}</div>}
    {open && <>
      <p><b>{open.item.businessName}</b> · {open.item.title} <button type="button" className="c5-btn secondary small" onClick={() => setOpen(null)}>{L('Retour à la liste')}</button></p>
      <label className="c5-field">{L('Motif ou réserves de la relecture')}<textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={2000} rows={2} /></label>
      <ul className="rl-versions">{open.documents.map(d => {
        const marks = open.reviews.filter(r => r.documentId === d.id && r.reviewerId && r.checksum).map(r => ({ decision: r.decision, version: r.version, checksum: r.checksum!, reviewer: r.reviewerId!, createdAt: r.createdAt }));
        const p = approvalStatus(marks, d.version, d.checksum, (open.producerKnown ?? []).includes(d.id));
        return <li key={d.id} className="rl-v"><span><b>{d.name}</b><small className={p.approved ? 'c5-review-ok' : 'c5-td-sub'}>v{d.version} · {p.approved ? L('Validé') : `${p.approvers.length}/${p.needed} ${L('validation(s)')}`}</small></span>
          <span className="c5-act-actions"><button type="button" className="c5-btn secondary small" onClick={() => void download(d)}><Download size={14} />{L('Ouvrir')}</button>
            <button type="button" className="c5-btn small" disabled={busy || comment.trim().length < 3} onClick={() => void decide(d, 'APPROVED_INTERNAL')}>{L('Valider en interne')}</button>
            <button type="button" className="c5-btn secondary small" disabled={busy || comment.trim().length < 3} onClick={() => void decide(d, 'CHANGES_REQUESTED')}>{L('Demander une correction')}</button></span></li>;
      })}</ul>
    </>}
  </section>;
}

export function ReviewerSpace({ countries, rights }: { countries: string[]; rights: string[] }) {
  const has = (r: ReviewerRight) => rights.includes(r);
  return <div id="relecture">
    <section className="c5-panel"><h2 className="c5-panel-title">{L('Relecture')}</h2>
      <p className="c5-td-sub">{L('Tes pays')} : {countries.join(', ')} · {rights.map(r => L(REVIEWER_RIGHT_LABEL[r as ReviewerRight] ?? r)).join(' · ')}</p></section>
    {(has('rules') || has('publish')) && <RulesPanel base="/v2/review/rules" countries={countries} />}
    {has('documents') && <ReviewerDocs />}
    {has('acts') && <ActTemplatesReview />}
  </div>;
}
