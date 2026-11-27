import { useState } from 'react';
import { AlertTriangle, FileSearch, HelpCircle, ListPlus, LoaderCircle, ShieldAlert } from 'lucide-react';
import { request } from './api';
import type { ContractReview } from './contractReview';
import type { Business, DocumentItem } from './types';
import { L } from './appI18n';
import { withAiName } from './djeliPersona';

const SEV: Record<string, { label: string; cls: string }> = { ELEVE: { label: 'Risque élevé', cls: 'bg-destructive/15 text-destructive' }, MOYEN: { label: 'À négocier', cls: 'bg-accent/30 text-foreground' }, FAIBLE: { label: 'Point mineur', cls: 'bg-muted text-muted-foreground' } };
const toB64 = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = ko; r.readAsDataURL(f); });

/** Revue d'un contrat reçu par Djeli : points d'attention indicatifs, jamais un avis juridique. */
export function ContractReviewPanel({ business, documents }: { business: Business; documents: DocumentItem[] }) {
  const pdfs = documents.filter(d => d.mimeType === 'application/pdf');
  const [docId, setDocId] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [r, setR] = useState<ContractReview | null>(null);
  async function run(body: Record<string, string>) {
    setBusy(true); setErr(''); setR(null);
    try { setR(await request<ContractReview>(`/v2/businesses/${business.id}/contract-review`, { method: 'POST', body: JSON.stringify(body) })); }
    catch (e) { setErr(e instanceof Error ? e.message : L('Analyse impossible.')); } finally { setBusy(false); }
  }
  async function upload(f: File | undefined) {
    if (!f) return; if (f.type !== 'application/pdf') return setErr(L('Choisis un fichier PDF.')); if (f.size > 5 * 1024 * 1024) return setErr(L('5 Mo maximum.'));
    await run({ contentBase64: await toB64(f), filename: f.name });
  }
  return <section className="ins-card" aria-label={withAiName(L('Revue de contrat par Djeli'), business.country)} style={{ marginBottom: 16 }}>
    <header><div><h2><FileSearch size={18} style={{ display: 'inline', marginRight: 6 }} />{withAiName(L('Fais relire un contrat reçu par Djeli'), business.country)}</h2><p>{withAiName(L('Djeli repère les clauses à risque et les points à négocier. Ce n’est pas un avis juridique.'), business.country)}</p></div></header>
    <div className="flex flex-wrap items-center gap-2">
      <label className="one-button primary cursor-pointer">{L('Importer un PDF')}<input type="file" accept="application/pdf" className="sr-only" disabled={busy} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {pdfs.length > 0 && <><span className="text-sm">{L('ou')}</span><select aria-label={L('Contrat du coffre')} className="min-w-0 max-w-full w-full sm:w-auto rounded-md border border-input bg-background px-2 py-2 text-sm" value={docId} onChange={e => setDocId(e.target.value)} disabled={busy}><option value="">{L('Choisir dans mes documents')}</option>{pdfs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <button className="one-button primary" disabled={!docId || busy} onClick={() => void run({ documentId: docId })}>{L('Analyser')}</button></>}
    </div>
    {busy && <p className="mt-3 flex items-center gap-2 text-sm" role="status"><LoaderCircle size={16} className="animate-spin" />{withAiName(L('Djeli lit ton contrat…'), business.country)}</p>}
    {err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
    {r && <div className="mt-4 grid gap-4">
      {(r.contractType || r.summary) && <p className="text-sm"><b>{r.contractType}</b>{r.contractType && r.summary ? ' · ' : ''}{r.summary}</p>}
      <div><h3 className="mb-2 flex items-center gap-2 font-semibold"><ShieldAlert size={16} />{L('Points d’attention')} ({r.findings.length})</h3>
        {r.findings.length ? <ul className="grid gap-2">{r.findings.map((f, i) => <li key={i} className="rounded-md border border-border p-3 text-sm"><div className="mb-1 flex flex-wrap items-center gap-2"><span className={`rounded px-2 py-0.5 text-xs font-semibold ${SEV[f.severity]?.cls}`}>{L(SEV[f.severity]?.label ?? f.severity)}</span>{f.clause && <b>{f.clause}</b>}</div><p>{f.issue}</p>{f.suggestion && <p className="mt-1 text-muted-foreground">→ {f.suggestion}</p>}</li>)}</ul> : <p className="text-sm text-muted-foreground">{withAiName(L('Djeli n’a relevé aucun point particulier, ce qui ne garantit pas l’absence de risque.'), business.country)}</p>}</div>
      {r.missing.length > 0 && <div><h3 className="mb-2 flex items-center gap-2 font-semibold"><ListPlus size={16} />{L('Clauses absentes à envisager')}</h3><ul className="list-disc pl-5 text-sm">{r.missing.map((m, i) => <li key={i}>{m}</li>)}</ul></div>}
      {r.questions.length > 0 && <div><h3 className="mb-2 flex items-center gap-2 font-semibold"><HelpCircle size={16} />{L('Questions à poser à ton avocat')}</h3><ul className="list-disc pl-5 text-sm">{r.questions.map((m, i) => <li key={i}>{m}</li>)}</ul></div>}
      <p className="flex gap-2 rounded-md border border-border bg-muted p-3 text-xs"><AlertTriangle size={16} className="shrink-0" />{L(r.disclaimer)}</p>
    </div>}
  </section>;
}
