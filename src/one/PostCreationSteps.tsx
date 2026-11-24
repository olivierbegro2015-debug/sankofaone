import './procedureStepsTerms';
import { useEffect, useState } from 'react';
import { Download, RefreshCw, Check, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { saveBlob, downloadAdminFile } from './adminFiles';
import type { DocumentItem, RecordItem } from './types';
import { PROCEDURE_CODES, PROCEDURE_LABELS, PROCEDURE_STATUS_LABELS, PROCEDURE_STATUSES, latestProcedureEvents, procedureClosed, type ProcedureCode, type ProcedureEvent, type ProcedureStatus } from './procedureSteps';

type Bundle = { enabled: boolean; events: ProcedureEvent[]; documents: DocumentItem[] };
const EMPTY_FORM = { status: 'IN_PROGRESS' as ProcedureStatus, note: '', source: '', documentId: '', reference: '', issueDate: '', authenticityConfirmed: false };
export function PostCreationSteps({ record, businessId, staff = false, onRefresh }: { record: RecordItem; businessId: string; staff?: boolean; onRefresh?: () => void }) {
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<ProcedureCode | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const base = staff ? `/v2/admin/procedures/${record.id}` : `/v2/businesses/${businessId}/formalizations/${record.id}/procedures`;
  useEffect(() => {
    let live = true;
    setBundle(null); setError(''); setEditing(null);
    if (record.status !== 'OFFICIAL_PROOF_RECORDED') return;
    void request<Bundle>(base).then(r => { if (live) setBundle(r); }).catch(e => { if (live) setError(e instanceof Error ? e.message : L('Le suivi n’a pas pu être chargé.')); });
    return () => { live = false; };
  }, [base, record.status, reload]);
  if (record.status !== 'OFFICIAL_PROOF_RECORDED' || bundle?.enabled === false) return null;
  const latest = latestProcedureEvents(bundle?.events ?? []);
  const download = async (doc: DocumentItem) => {
    setBusy(true); setError('');
    try {
      if (staff) await downloadAdminFile(doc);
      else {
        const file = await request<{ name: string; mimeType: string; contentBase64: string }>(`/v2/businesses/${businessId}/documents/${doc.id}/download`);
        const bytes = Uint8Array.from(atob(file.contentBase64), char => char.charCodeAt(0));
        saveBlob(new Blob([bytes], { type: file.mimeType }), file.name);
      }
    } catch (e) { setError(e instanceof Error ? e.message : L('Document indisponible.')); }
    finally { setBusy(false); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff || !editing || busy) return;
    setBusy(true); setError('');
    try {
      await request(base, { method: 'POST', body: JSON.stringify({ ...form, step: editing, previousEventId: latest[editing]?.id ?? null }) });
      setReload(n => n + 1); onRefresh?.();
    } catch (ex) { setError(ex instanceof Error ? ex.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };
  return <div className="mt-6 border-t border-border pt-5" aria-label={L('Après la création')}>
    <h3 className="mb-3 text-base font-semibold">{L('Après la création')}</h3>
    {error && <div role="alert"><p className="one-r-error">{error}</p><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setReload(n => n + 1)}><RefreshCw size={14} />{L('Réessayer')}</Button></div>}
    {!bundle && !error && <p role="status">{L('Chargement…')}</p>}
    {bundle && <ul className="divide-y divide-border">{PROCEDURE_CODES.map(step => {
      const event = latest[step];
      const doc = bundle.documents.find(d => d.id === event?.documentId);
      return <li key={step} className="py-3">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><strong>{L(PROCEDURE_LABELS[step])}</strong><p className="text-sm text-muted-foreground">{L(PROCEDURE_STATUS_LABELS[event?.status ?? 'TO_CONFIRM'])}</p>{step === 'DGI' && <p className="text-sm text-muted-foreground">{L(record.data['dfeRequested'] === 'oui' ? 'Option fiscale demandée' : 'Option fiscale non demandée')}</p>}</div>
          {staff && !procedureClosed(event) && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setEditing(step); setForm({ ...EMPTY_FORM }); }} aria-label={`${L('Mettre à jour la démarche')} · ${step}`}><Pencil size={14} />{L('Mettre à jour')}</Button>}
        </div>
        {event && <div className="mt-2 break-words text-sm"><p>{event.note}</p>{event.reference && <p>{event.reference} · {event.issueDate}</p>}{event.source && <a className="underline" href={event.source} target="_blank" rel="noreferrer">{L('Source du contrôle')} ↗</a>}</div>}
        {doc && <Button type="button" className="mt-2 max-w-full" variant="outline" size="sm" disabled={busy} onClick={() => void download(doc)} aria-label={`${L('Télécharger')} ${doc.name}`}><Download size={14} /><span className="min-w-0 truncate">{doc.name}</span></Button>}
        {editing === step && <form onSubmit={e => void save(e)} className="mt-4 grid gap-3">
          <label className="c5-field">{L('Étape')}<select aria-label={L('Étape')} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as ProcedureStatus, authenticityConfirmed: false })}>{PROCEDURE_STATUSES.map(status => <option key={status} value={status}>{L(PROCEDURE_STATUS_LABELS[status])}</option>)}</select></label>
          <label className="c5-field">{L('Compte rendu de l’étape')}<textarea required minLength={form.status === 'NOT_APPLICABLE' ? 10 : 3} maxLength={2000} rows={3} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label>
          {(form.status === 'PROOF_RECEIVED' || form.status === 'VERIFIED') && <label className="c5-field">{L('Pièce source du coffre')}<select aria-label={L('Pièce source du coffre')} required value={form.documentId} onChange={e => setForm({ ...form, documentId: e.target.value, authenticityConfirmed: false })}><option value="">{L('Choisir un document')}</option>{bundle.documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
          {(form.status === 'VERIFIED' || form.status === 'NOT_APPLICABLE') && <label className="c5-field">{L('Source du contrôle')}<input type="url" required maxLength={1000} value={form.source} onChange={e => setForm({ ...form, source: e.target.value, authenticityConfirmed: false })} /></label>}
          {form.status === 'VERIFIED' && <><label className="c5-field">{L('Référence sur la pièce')}<input required maxLength={160} value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value, authenticityConfirmed: false })} /></label><label className="c5-field">{L('Date de la pièce')}<input type="date" required value={form.issueDate} onChange={e => setForm({ ...form, issueDate: e.target.value, authenticityConfirmed: false })} /></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={form.authenticityConfirmed} onChange={e => setForm({ ...form, authenticityConfirmed: e.target.checked })} />{L('J’ai vérifié cette pièce auprès de l’autorité émettrice.')}</label></>}
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}><Check size={14} />{busy ? L('Enregistrement…') : L('Enregistrer')}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(null)}>{L('Annuler')}</Button></div>
        </form>}
      </li>;
    })}</ul>}
    {bundle && bundle.events.length > 0 && <details className="mt-3 text-sm"><summary>{L('Historique · 100 dernières étapes au maximum par démarche')}</summary><ul className="mt-2 space-y-2">{[...bundle.events].reverse().map(event => <li key={event.id} className="break-words">{event.step} · {L(PROCEDURE_STATUS_LABELS[event.status])} · {event.createdAt.slice(0, 10)} · {event.actorName}<p>{event.note}</p></li>)}</ul></details>}
  </div>;
}