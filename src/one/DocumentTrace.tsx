// F11 TRUST — « D'où vient ce document ? » in the vault: dossier, producer, version, date, fingerprint, stages,
// version chain and share links, plus a local file check (the file is hashed in the browser, never uploaded).
import { useEffect, useRef, useState } from 'react';
import { History, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { request } from './api';
import './lot4Terms';
import { L, appLocale } from './appI18n';
import type { DocumentItem } from './types';
import { DOC_STATUS_LABEL } from './documentStatus';
import { fieldLabel, SOURCE_LABELS, type LinkSource } from './dossierDocuments';
import { ACTION_LABEL, FINGERPRINT_NOTE, SHARE_STATE_LABEL, STAGE_LABEL, VERDICT_TEXT, compareFile, shareState, traceStages, type DocumentTraceData, type FileVerdict } from './documentTrace';
import { sha256OfFile } from './verification';

const ROLE_LABEL = { GENERATED: 'Produit pour le dossier', CLIENT_PIECE: 'Pièce du dossier', DEPOSIT_PROOF: 'Preuve de dépôt', OFFICIAL_PROOF: 'Preuve officielle' } as const;

export function DocumentTrace({ businessId, document, onClose }: { businessId: string; document: DocumentItem; onClose: () => void }) {
  const [t, setT] = useState<DocumentTraceData | null>(null);
  const [error, setError] = useState('');
  const [verdict, setVerdict] = useState<FileVerdict | null>(null);
  const [checking, setChecking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    request<DocumentTraceData>(`/v2/businesses/${businessId}/documents/${document.id}/trace`, { fresh: true }).then(x => { if (live) setT(x); }).catch(e => { if (live) setError(e instanceof Error ? e.message : L('Chargement impossible.')); });
    return () => { live = false; };
  }, [businessId, document.id]);
  const date = (iso: string) => new Intl.DateTimeFormat(appLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  async function check(f: File | undefined) {
    if (!f || !t) return;
    setChecking(true); setVerdict(null);
    try { setVerdict(compareFile(await sha256OfFile(f), t)); } finally { setChecking(false); if (file.current) file.current.value = ''; }
  }
  return <div className="dv-details dv-trace" aria-label={L('D’où vient ce document ?')}>
    <strong><History size={15} />{L('D’où vient ce document ?')}</strong>
    {error && <p role="alert" className="one-error">{error}</p>}
    {!t && !error && <p role="status"><LoaderCircle size={15} className="one-r-spin" /> {L('Chargement…')}</p>}
    {t && <>
      <ol className="dv-trace-stages">{traceStages(t).map(s => <li key={s} className={`stg-${s.toLowerCase()}`}>{L(STAGE_LABEL[s])}</li>)}</ol>
      <p className="dv-trace-status">{L('Statut')} : <b>{L(DOC_STATUS_LABEL[t.status])}</b></p>
      <dl className="dv-trace-facts">
        <dt>{L('Version')}</dt><dd>v{t.doc.version} · {date(t.doc.createdAt)}</dd>
        {t.links.length > 0 && <><dt>{L('Dossier')}</dt><dd>{t.links.map((l, i) => <span key={i}>{l.recordTitle} · {L(ROLE_LABEL[l.role])}{l.field ? ` (${L(fieldLabel(l.field))})` : ''} · {L(SOURCE_LABELS[l.source as LinkSource] ?? l.source)}<br /></span>)}</dd></>}
        {(t.jobs.length > 0 || t.links.some(l => l.action)) && <><dt>{L('Produit par')}</dt><dd>{[...new Set(t.links.map(l => l.action).filter(Boolean))].map(a => L(ACTION_LABEL[a] ?? a)).join(' · ') || 'SANKOFA ONE'}{t.jobs.length ? ` · ${L('générateur')} ${t.jobs.at(-1)?.generatorVersion ?? ''}` : ''}</dd></>}
        <dt>{L('Empreinte SHA-256')}</dt><dd><code>{t.doc.checksum}</code></dd>
      </dl>
      {(t.ancestors.length > 0 || t.descendants.length > 0) && <div className="dv-trace-chain"><b>{L('Chaîne des versions')}</b><ul>
        {[...t.ancestors].reverse().map(v => <li key={v.id}>{v.name} · v{v.version} · {date(v.createdAt)} · {L('version d’origine')}</li>)}
        <li className="is-here">{t.doc.name} · v{t.doc.version} · {L('ce document')}</li>
        {t.descendants.map(v => { const from = v.parentId ? t.descendants.find(x => x.id === v.parentId) : undefined; return <li key={v.id}>{v.name} · v{v.version} · {date(v.createdAt)} · {L(v.relation === 'SIGNED' ? 'version signée' : 'version corrigée')}{from ? ` · ${L('faite à partir de')} v${from.version}` : ''}</li>; })}
      </ul><small>{L('Les anciennes versions sont gardées telles quelles : personne ne peut les changer.')}</small></div>}
      {t.shares && t.shares.length > 0 && <div className="dv-trace-chain"><b>{L('Liens de partage')}</b><ul>{t.shares.map((s, i) => <li key={i}>{s.recipient} · {L(SHARE_STATE_LABEL[shareState(s)])} · {s.downloads}{s.maxDownloads !== null ? `/${s.maxDownloads}` : ''} {L('téléchargement(s)')}</li>)}</ul></div>}
      <div className="dv-trace-check">
        <button type="button" className="c5-btn small secondary" onClick={() => file.current?.click()} disabled={checking}><ShieldCheck size={14} />{L('Vérifier un fichier reçu')}</button>
        <input ref={file} type="file" className="aux-visually-hidden" aria-label={L('Choisir le fichier à vérifier')} onChange={e => void check(e.target.files?.[0])} />
        {verdict && <p role="status" className={verdict === 'DIFFERENT' ? 'one-error' : 'dv-trace-ok'}>{L(VERDICT_TEXT[verdict])}</p>}
        <small>{L('Le fichier reste sur ton appareil : seule son empreinte est comparée.')}</small>
      </div>
      <p>{L(FINGERPRINT_NOTE)}</p>
    </>}
    <button type="button" className="dv-close" onClick={onClose} aria-label={L('Fermer')}><X size={15} /></button>
  </div>;
}
