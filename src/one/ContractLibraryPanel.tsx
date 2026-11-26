import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileSignature, LoaderCircle, Search } from 'lucide-react';
import { request } from './api';
import { CONTRACT_GROUPS, FEATURE_LABEL, REVIEW_LABEL, contractRequestError, fieldLabel, type ContractMeta } from './contractLibrary';
import type { Business } from './types';
import { Button } from '@/components/ui/button';
import { GuidedFields } from './GuidedFields';
import { NATIONAL_LAW, autoActsCountry, contractAvailable, localizeLegalText } from './nationalLaw';

const input = 'w-full rounded-md border border-input bg-background px-2 py-2 text-sm';
const LONG = /objet|annexe|clause|description|calendrier|echeancier|conditions|missions|obligations|perimetre|livrables/;

/** Bibliothèque de contrats automatisés (OHADA, adaptée au droit national du pays de l’entreprise) : génère des projets Word archivés, jamais des contrats validés. */
export function ContractLibraryPanel({ business, onGenerated }: { business: Business; onGenerated?: () => void }) {
  const [catalog, setCatalog] = useState<ContractMeta[]>([]); const [warning, setWarning] = useState('');
  const [query, setQuery] = useState(''); const [id, setId] = useState('');
  const [values, setValues] = useState<Record<string, string>>({}); const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [ack, setAck] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => { void import('./contractCatalog.data').then(m => { setCatalog(m.CONTRACT_CATALOG); setWarning(m.CONTRACT_CATALOG_WARNING); }); }, []);
  const meta = catalog.find(c => c.id === id);
  // Un projet déjà rédigé n'est pas recréé par un second clic : toute modification des réponses rouvre le bouton.
  useEffect(() => { setDone(''); }, [values, features, ack]);
  const filtered = useMemo(() => { const q = query.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); return catalog.filter(c => contractAvailable(c.id, business.country)).filter(c => !q || `${c.id} ${c.title}`.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(q)); }, [catalog, query, business.country]);
  if (!autoActsCountry(business.country)) return null;

  function pick(next: string) { setId(next); setValues({}); setFeatures({}); setAck(false); setReady(false); setErr(''); setDone(''); }
  async function generate() {
    if (!meta) return;
    const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ''));
    const req = { values: clean, features, acknowledgeFormalities: ack };
    const e = contractRequestError(meta, req); if (e) return setErr(e);
    setBusy(true); setErr(''); setDone('');
    try {
      const r = await request<{ name: string; pdfName: string; missing: string[]; contentBase64: string; pdfBase64: string }>(`/v2/businesses/${business.id}/contract-library`, { method: 'POST', body: JSON.stringify({ contractId: meta.id, ...req }) });
      const save = (b64: string, type: string, filename: string) => {
        const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type }));
        const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      };
      save(r.contentBase64, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', r.name);
      setTimeout(() => save(r.pdfBase64, 'application/pdf', r.pdfName), 400);
      setDone(`Projet Word et PDF enregistrés dans tes documents (Contrats)${r.missing.length ? ` — ${r.missing.length} champ(s) facultatif(s) restent à compléter` : ''}.`);
      onGenerated?.();
    } catch (x) { setErr(x instanceof Error ? x.message : 'Génération impossible.'); } finally { setBusy(false); }
  }

  return <section className="ins-card" aria-label="Contrats automatisés" style={{ marginBottom: 16 }}>
    <header><div><h2><FileSignature size={18} style={{ display: 'inline', marginRight: 6 }} />Contrats automatisés OHADA · {NATIONAL_LAW[business.country]?.name}</h2><p>{catalog.filter(c => contractAvailable(c.id, business.country)).length || 64} modèles : commercial, RH, numérique, sociétés, financement, immobilier, logistique. Tu remplis, Sankofa rédige le projet en Word et en PDF.</p></div></header>
    <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
      <label className="relative"><Search size={14} className="absolute left-2 top-3 text-muted-foreground" /><input aria-label="Rechercher un contrat" className={`${input} pl-7`} placeholder="Rechercher (bail, CDI, NDA…)" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="Modèle de contrat" className={input} value={id} onChange={e => pick(e.target.value)}>
        <option value="">Choisir un contrat</option>
        {Object.entries(CONTRACT_GROUPS).map(([g, label]) => { const items = filtered.filter(c => c.group === g); return items.length ? <optgroup key={g} label={label}>{items.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</optgroup> : null; })}
      </select>
    </div>
    {meta && <div className="mt-4 grid gap-3">
      <p className="text-xs text-muted-foreground"><b>{REVIEW_LABEL[meta.review]}</b> · {localizeLegalText(meta.reference, business.country)}{meta.notes ? ` · ${localizeLegalText(meta.notes, business.country)}` : ''}</p>
      <GuidedFields key={id} onReady={setReady}>
        {meta.required_for_generation.map(k => {
          const t = meta.variable_types[k]; const req = meta.required_for_generation.includes(k);
          return <label key={k} className={`grid gap-1 text-sm ${LONG.test(k) ? 'sm:col-span-2' : ''}`}><span>{fieldLabel(k)}{req && <b className="text-destructive"> *</b>}</span>
            {LONG.test(k) && t === 'string' ? <textarea className={input} rows={2} maxLength={2000} value={values[k] ?? ''} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} />
              : <input required={req} className={input} type={t === 'date' ? 'date' : 'text'} inputMode={t === 'integer' ? 'numeric' : undefined} maxLength={2000} value={values[k] ?? ''} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} />}</label>;
        })}
      </GuidedFields>
      <details><summary className="cursor-pointer py-3 font-medium">Informations facultatives et clauses</summary><div className="grid gap-3 sm:grid-cols-2">{meta.variables.filter(k => !meta.required_for_generation.includes(k)).map(k => <label key={k} className="grid gap-1 text-sm">{fieldLabel(k)}<input className={input} type={meta.variable_types[k] === 'date' ? 'date' : 'text'} value={values[k] ?? ''} maxLength={2000} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} /></label>)}</div>
      {meta.features.map(f => <label key={f} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!features[f]} onChange={e => setFeatures(x => ({ ...x, [f]: e.target.checked }))} />{FEATURE_LABEL[f] ?? f}</label>)}
      </details>
      {meta.review === 'FORMALITES' && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} />Je comprends que ce contrat exige des formalités (notaire, enregistrement ou publicité) et que le projet n’est pas signable en l’état.</label>}
      <p className="text-xs text-muted-foreground">Annexes à prévoir : {meta.annexes.join(' ; ')}</p>
      {ready && <div><Button disabled={busy || Boolean(done)} onClick={() => void generate()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : null}Confirmer · Word et PDF</Button></div>}
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      {done && <p role="status" className="text-sm">{done}</p>}
      <p className="flex gap-2 rounded-md border border-border bg-muted p-3 text-xs"><AlertTriangle size={16} className="shrink-0" />{warning}</p>
    </div>}
  </section>;
}
