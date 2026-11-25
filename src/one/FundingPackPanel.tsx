import { useEffect, useState } from 'react';
import { Download, FileText, LoaderCircle, Presentation } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { GuidedFields } from './GuidedFields';
import { countryPack } from './countries';
import { officialLang } from './simulator';
import { FUNDING_DOCS, FUNDING_FIELDS, FUNDING_LANGS, currencyLabel, defaultFundingLang, fundingPackError, type FundingDoc, type FundingLang, type FundingValues } from './fundingPack';
import './fundingTerms';
import type { Business } from './types';
import { useVaultDraft } from './useVaultDraft';

type Saved = { values: FundingValues; docs: FundingDoc[]; lang: FundingLang; anonymous: boolean };
const keyFor = (userId: string, businessId: string) => `one-offline-cache:user:${userId}:funding:${businessId}`;
const download = (b64: string, type: string, name: string) => {
  const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
};

/** Développer · Bankability: the owner answers once, Sankofa One lays out the business plan, pitch deck, teaser and one pager. */
export function FundingPackPanel({ business, userId, onGenerated }: { business: Business; userId: string; onGenerated?: () => void }) {
  const currency = currencyLabel(countryPack(business.country)?.currency);
  const [values, setValues] = useState<FundingValues>({});
  const [docs, setDocs] = useState<FundingDoc[]>(['BUSINESS_PLAN', 'PITCH_DECK', 'TEASER', 'ONE_PAGER']);
  const [lang, setLang] = useState<FundingLang>(() => defaultFundingLang(officialLang(business.country)));
  const [anonymous, setAnonymous] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [files, setFiles] = useState<{ name: string; mimeType: string; contentBase64: string }[]>([]);

  const draft = useVaultDraft<Saved>(userId, business.id, 'funding', keyFor(userId, business.id));
  useEffect(() => {
    if (!draft.loaded || loaded) return;
    const s = draft.restored;
    if (s) { setValues(s.values ?? {}); if (s.docs?.length) setDocs(s.docs); if (s.lang) setLang(s.lang); setAnonymous(Boolean(s.anonymous)); }
    setLoaded(true);
  }, [draft.loaded, draft.restored, loaded]);
  const { save } = draft;
  useEffect(() => { if (loaded) save({ values, docs, lang, anonymous }); }, [loaded, values, docs, lang, anonymous, save]);

  const set = (k: string, v: string) => setValues(x => ({ ...x, [k]: v }));
  const toggle = (d: FundingDoc) => setDocs(x => x.includes(d) ? x.filter(y => y !== d) : [...x, d]);

  async function generate() {
    const e = fundingPackError(values, docs); if (e) return setError(L(e));
    setBusy(true); setError(''); setFiles([]);
    try {
      const r = await request<{ files: { name: string; mimeType: string; contentBase64: string }[] }>(`/v2/businesses/${business.id}/funding-pack`, { method: 'POST', body: JSON.stringify({ values, docs, lang, anonymousTeaser: anonymous }) });
      setFiles(r.files);
      r.files.forEach((f, i) => setTimeout(() => download(f.contentBase64, f.mimeType, f.name), i * 400));
      onGenerated?.();
    } catch (x) { setError(x instanceof Error ? x.message : L('Génération impossible.')); } finally { setBusy(false); }
  }

  if (!loaded) return null;
  return <section className="c5-panel fp-panel" aria-label={L('Mes documents de financement')}>
    <div className="c5-panel-head"><div><h2 className="c5-panel-title"><Presentation size={18} /> {L('Mes documents de financement')}</h2><p className="c5-sub">{L('Réponds une seule fois : Sankofa One prépare ton business plan, ton pitch deck, ton teaser et ton one pager.')}</p><p className="c5-sub">{L(draft.kept ? 'Tes réponses sont gardées chiffrées sur cet appareil.' : 'Tes réponses ne sont pas gardées sur cet appareil. Ouvre ton coffre hors connexion pour les garder chiffrées.')}</p></div></div>
    <div className="fp-docs">{FUNDING_DOCS.map(d => <label key={d.id} className={`fp-doc ${docs.includes(d.id) ? 'on' : ''}`}><input type="checkbox" checked={docs.includes(d.id)} onChange={() => toggle(d.id)} /><span><b>{d.label}</b><small>{L(d.text)}</small><em>{d.formats}</em></span></label>)}</div>
    <GuidedFields onReady={setReady}>
      {FUNDING_FIELDS.map(f => <label key={f.key} className="c5-field"><span>{L(f.label)}{f.kind === 'number' ? ` (${currency})` : ''}{f.required && <b aria-hidden> *</b>}</span>
        {f.kind === 'select' ? <select required={f.required} value={values[f.key] ?? ''} onChange={e => set(f.key, e.target.value)}><option value="">{L('Choisir')}</option>{(f.options ?? []).map(([k, l]) => <option key={k} value={k}>{L(l)}</option>)}</select>
          : f.kind === 'long' ? <textarea required={f.required} rows={3} maxLength={1200} value={values[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
          : <input required={f.required} inputMode={f.kind === 'text' ? undefined : 'decimal'} maxLength={f.max ?? 30} value={values[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />}
      </label>)}
    </GuidedFields>
    {ready && <div className="fp-final">
      <div className="fp-options">
        <label className="c5-field">{L('Langue des documents')}<select value={lang} onChange={e => setLang(e.target.value as FundingLang)}>{FUNDING_LANGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {docs.includes('TEASER') && <label className="fp-check"><input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} />{L('Teaser sans le nom de mon entreprise')}</label>}
      </div>
      <button className="c5-btn" disabled={busy || !docs.length} onClick={() => void generate()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : <FileText size={16} />}{L('Préparer mes documents')}</button>
    </div>}
    {error && <p role="alert" className="one-error">{error}</p>}
    {files.length > 0 && <div role="status" className="fp-files"><p><b>{L('Tes documents sont prêts et rangés dans « Mes dossiers ».')}</b></p><ul>{files.map(f => <li key={f.name}><button type="button" className="c5-link-inline" onClick={() => download(f.contentBase64, f.mimeType, f.name)}><Download size={14} /> {f.name}</button></li>)}</ul></div>}
  </section>;
}
