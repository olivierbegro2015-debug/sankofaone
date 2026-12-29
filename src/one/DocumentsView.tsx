import '@/one/v5/plainTerms';
import './lotBTerms';
import { rotatePhoto } from './rotatePhoto';
import { DOC_STATUS_HELP, DOC_STATUS_LABEL, depositDocumentIds, documentStatus, officialDocumentIds } from './documentStatus';
import { DocumentTrace } from './DocumentTrace';
import { useRef, useState } from 'react';
import './uxLotCTerms';
import { QrCode, BadgeCheck, CheckCircle2, Download, FileSignature, LoaderCircle, MoreHorizontal, PenLine, File, FileImage, FileText, FolderOpen, Search, ShieldCheck, UploadCloud, X, Camera, RotateCw } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { request } from './api';
import type { Business, DocumentItem, RecordItem } from './types';
import './auxiliary.css';
import './documents.css';
import { SignatureDialog } from './SignatureDialog';
import { SeriesSignDialog, SeriesSignatureList } from './SeriesSignature';
import { Users } from 'lucide-react';
import { getTrackingLink } from './tracking.functions';
import { getVerificationLink } from './verification.functions';
import QRCode from 'qrcode';
import { L, appLocale } from './appI18n';
import { categoryCounts, groupVersions, visibleGroups } from './vault';
import { userErrorText } from './userError';
import { documentsToSign } from './signQueue';
import { ShareDialog, SharesList } from './VaultShares';
import { Pager, usePaged } from './Pager';
import { Link2, History } from 'lucide-react';
import { readFileBase64 } from './fileBase64';
import { useServerFn } from '@tanstack/react-start';
import { ScanLine } from 'lucide-react';
import { recognizeDocument } from './documentRecognition.functions';
import { DOC_KIND_LABEL, VAULT_CATEGORY, suggestedName } from './documentKind';
import './documentPhotoTerms';

const CATEGORIES = ['Identité', 'Entreprise', 'Comptabilité', 'Juridique', 'Financier', 'Fiscal', 'Financement', 'Autre'];
const LIMIT = 5 * 1024 * 1024;
const MIMES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', txt: 'text/plain' };
const sizeLabel = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} Ko` : `${(size / 1024 / 1024).toFixed(1)} Mo`;
const dateLabel = (date: string) => new Date(date).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

const fileBase64 = (file: File) => readFileBase64(file, 'La lecture du fichier a échoué. Réessaie avec un autre fichier.');

export function DocumentsView({ business, documents, records = [], onRefresh }: { business: Business; documents: DocumentItem[]; records?: RecordItem[]; onRefresh: () => void }) {
  const official = officialDocumentIds(records);
  const deposited = depositDocumentIds(records);
  const [tracing, setTracing] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Tous');
  const [uploadCategory, setUploadCategory] = useState('Entreprise');
  const [uploading, setUploading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const recognize = useServerFn(recognizeDocument);
  const smartInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  // Document read automatically: name and category are proposed, the person checks them before anything is stored.
  const [proposal, setProposal] = useState<{ mimeType: string; b64: string; name: string; category: string; found: string } | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [qr, setQr] = useState<{ id: string; url: string; img: string; mode: 'track' | 'verify' } | null>(null);
  async function showQr(document: DocumentItem, mode: 'track' | 'verify' = 'track') {
    if (qr?.id === document.id && qr.mode === mode) { setQr(null); return; }
    try { const { url } = await (mode === 'verify' ? getVerificationLink : getTrackingLink)({ data: { documentId: document.id } }); setQr({ id: document.id, url, mode, img: await QRCode.toDataURL(url, { margin: 1, width: 180 }) }); } catch (e) { setError(userErrorText(e, L('Le QR code n’a pas pu être créé. Réessaie.'))); }
  }
  const [error, setError] = useState('');
  const [signing, setSigning] = useState<DocumentItem | null>(null);
  const [series, setSeries] = useState<DocumentItem | null>(null);
  const [seriesKey, setSeriesKey] = useState(0);
  const [success, setSuccess] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sharing, setSharing] = useState<DocumentItem | null>(null);
  const [shareKey, setShareKey] = useState(0);
  const [history, setHistory] = useState<string | null>(null);
  // « Signés » is a status filter (same rule as its counter), separate from the category chips.
  const [signedOnly, setSignedOnly] = useState(false);
  const statusOf = (d: DocumentItem) => documentStatus(d, official, deposited);
  const groups = visibleGroups(documents, { category, search, signedOnly }, d => statusOf(d) === 'SIGNED', c => L(c));
  // One download at a time, even on a double tap before the button turns disabled.
  const downloadLock = useRef(false);
  const filtered = groups.map(g => g.latest);
  const toSign = documentsToSign(documents);
  const paged = usePaged(filtered, `${category}|${search}|${signedOnly}`);
  const olderOf = (id: string) => groups.find(g => g.latest.id === id)?.older ?? [];

  async function upload(file?: File) {
    if (!file || uploading) return;
    setError(''); setSuccess('');
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const mimeType = file.type || MIMES[extension] || '';
    if (!Object.values(MIMES).includes(mimeType)) { setError(L('Choisis un document PDF, PNG, JPEG ou texte.')); return; }
    if (!file.size || file.size > LIMIT) { setError(L('Le fichier doit contenir des données et ne pas dépasser 5 Mo.')); return; }
    setUploading(true);
    try {
      setProposal({ name: file.name.slice(0, 170), category: uploadCategory, mimeType, b64: await fileBase64(file), found: '' });
    } catch (failure) { setError(userErrorText(failure, L("Le document n’a pas pu être enregistré."))); }
    finally { setUploading(false); if (input.current) input.current.value = ''; }
  }

  async function recognizeFile(file?: File) {
    if (!file || uploading) return;
    setError(''); setSuccess(''); setProposal(null);
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const mimeType = file.type || MIMES[extension] || '';
    if (mimeType !== 'application/pdf' && mimeType !== 'image/png' && mimeType !== 'image/jpeg') { setError(L('Choisis une photo ou un PDF.')); return; }
    if (!file.size || file.size > LIMIT) { setError(L('Le fichier doit contenir des données et ne pas dépasser 5 Mo.')); return; }
    setUploading(true);
    try {
      const b64 = await fileBase64(file);
      const base = { mimeType, b64, name: file.name.slice(0, 170), category: uploadCategory, found: '' };
      const r = await recognize({ data: { mimeType, contentBase64: b64, businessId: business.id, purpose: 'vault' } });
      if (!r.ok) { setProposal(base); setError(L(r.message)); }
      else if (!r.result.readable || r.result.kind === 'OTHER') { setProposal(base); setError(L('Le document n’a pas pu être reconnu. Tu peux le classer toi-même.')); }
      else setProposal({ ...base, name: suggestedName(r.result, file.name), category: VAULT_CATEGORY[r.result.kind], found: DOC_KIND_LABEL[r.result.kind] });
    } catch (failure) { setError(userErrorText(failure, L('Le document n’a pas pu être reconnu. Tu peux le classer toi-même.'))); }
    finally { setUploading(false); if (smartInput.current) smartInput.current.value = ''; }
  }
  async function storeProposal() {
    if (!proposal || uploading) return;
    const name = proposal.name.replace(/[\r\n\x00-\x1f]/g, ' ').trim();
    if (!name) { setError(L('Écris le nom du document.')); return; }
    setUploading(true); setError('');
    try {
      const stored = await request<{ name: string; category: string; duplicate?: boolean }>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name, category: proposal.category, mimeType: proposal.mimeType, contentBase64: proposal.b64 }) });
      setSuccess(stored.duplicate ? `${L('Ce fichier était déjà dans ton coffre')} : ${stored.name} (${L(stored.category)}). ${L('Rien n’a été ajouté.')}` : `${name} a été ajouté au coffre. L’ajout d’une pièce ne constitue pas une validation officielle.`);
      setProposal(null); onRefresh();
    } catch (failure) { setError(userErrorText(failure, L("Le document n’a pas pu être enregistré."))); }
    finally { setUploading(false); }
  }
  async function turnProposal() {
    if (!proposal || uploading) return;
    setUploading(true); setRotating(true); setError('');
    try { setProposal({ ...proposal, b64: await rotatePhoto(proposal.b64, proposal.mimeType, LIMIT), found: '' }); }
    catch (e) { setError(L(e instanceof Error ? e.message : 'Rotation impossible sur ce téléphone. Tu peux envoyer la photo telle quelle.')); }
    finally { setUploading(false); setRotating(false); }
  }

  async function download(document: DocumentItem) {
    if (downloadLock.current) return;
    downloadLock.current = true; setDownloading(document.id); setError(''); setSuccess('');
    try {
      const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/businesses/${business.id}/documents/${document.id}/download`);
      const binary = atob(file.contentBase64); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: file.mimeType });
      if (!globalThis.crypto?.subtle) throw new Error(L('La vérification du document nécessite une connexion sécurisée à l’application.'));
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (hash !== document.checksum) throw new Error(L('L’empreinte du document ne correspond pas. Le téléchargement a été interrompu.'));
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url; link.download = document.name;
      window.document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSuccess(`Intégrité vérifiée : ${document.name}.`);
    } catch (failure) { setError(userErrorText(failure, L("Le téléchargement a échoué."))); }
    finally { downloadLock.current = false; setDownloading(null); }
  }

  const latestAll = groupVersions(documents).map(g => g.latest);
  const signedCount = latestAll.filter(d => statusOf(d) === 'SIGNED').length;
  const officialCount = latestAll.filter(d => statusOf(d) === 'OFFICIAL_VERIFIED').length;
  const categories = ['Tous', ...Array.from(new Set(documents.map(d => d.category))).sort((a, b) => a.localeCompare(b, 'fr'))];
  const counts = categoryCounts(documents);
  const pick = () => input.current?.click();

  return <section className="dv">
    <div className="dv-stats">
      <button type="button" className={category === 'Tous' && !search && !signedOnly ? 'on' : ''} onClick={() => { setCategory('Tous'); setSearch(''); setSignedOnly(false); }}><FolderOpen size={19} /><strong>{latestAll.length}</strong><span>{L('Documents')}</span></button>
      <button type="button" className={toSign.length ? 'hot' : ''} disabled={!toSign.length} onClick={() => window.document.getElementById('a-signer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><PenLine size={19} /><strong>{toSign.length}</strong><span>{L('À signer')}</span></button>
      <button type="button" className={signedOnly ? 'on' : ''} aria-pressed={signedOnly} disabled={!signedCount && !signedOnly} onClick={() => { setSignedOnly(v => !v); setCategory('Tous'); }}><FileSignature size={19} /><strong>{signedCount}</strong><span>{L('Signés')}</span></button>
      <div><BadgeCheck size={19} /><strong>{officialCount}</strong><span>{L('Preuves officielles')}</span></div>
    </div>

    {toSign.length > 0 && <div className="dv-sign" id="a-signer" aria-labelledby="dv-sign-title">
      <div className="dv-sign-head"><span className="dv-sign-icon"><PenLine size={19} /></span><div><h3 id="dv-sign-title">{L('À signer')} · {toSign.length}</h3><p>{L('Relis puis signe. L’original est gardé tel quel.')}</p></div></div>
      <ul className="dv-sign-list">{toSign.map(d => <li key={d.id}><FileText size={17} /><span>{d.name.replace(/\.pdf$/i, '')}</span><span className="dv-sign-actions"><button type="button" className="c5-btn small secondary" disabled={downloading !== null} onClick={() => void download(d)}><Download size={15} />{L('Relire')}</button><button type="button" className="c5-btn small" onClick={() => setSigning(d)}><PenLine size={15} />{L('Signer')}</button></span></li>)}</ul>
    </div>}

    {error && <div role="alert" className="dv-feedback dv-error"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label={L('Fermer le message')}><X size={15} /></button></div>}
    {success && <div role="status" className="dv-feedback dv-success"><CheckCircle2 size={17} /><span>{success}</span><button type="button" onClick={() => setSuccess('')} aria-label={L('Fermer le message')}><X size={15} /></button></div>}

    <div className={`dv-vault ${dragging ? 'is-dragging' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); if (!uploading) void upload(event.dataTransfer.files[0]); }}>
      <div className="dv-vault-head">
        <div><h2>{L('Ton coffre')} · {business.name}</h2><p className="dv-trust"><ShieldCheck size={14} />{L('Tes fichiers sont protégés : personne ne peut les changer.')}</p></div>
        <div className="dv-add">
          <label className="dv-add-cat"><span>{L('Classer dans')}</span><select id="document-category" value={uploadCategory} onChange={event => setUploadCategory(event.target.value)} disabled={uploading}>{CATEGORIES.map(value => <option key={value} value={value}>{L(value)}</option>)}</select></label>
          <button type="button" className="c5-btn" onClick={pick} disabled={uploading}>{uploading ? <LoaderCircle size={16} className="one-r-spin" /> : <UploadCloud size={16} />}{uploading ? L('Envoi…') : L('Ajouter un document')}</button>
          <button type="button" className="c5-btn secondary" onClick={() => cameraInput.current?.click()} disabled={uploading}><Camera size={16} />{L('Prendre une photo')}</button>
          <button type="button" className="c5-btn secondary" onClick={() => smartInput.current?.click()} disabled={uploading}><ScanLine size={16} />{L('Reconnaître et classer')}</button>
        </div>
        <p className="dv-formats">{L('Photo (JPEG ou PNG), PDF ou texte, 5 Mo maximum. Cadre les quatre coins, sans reflet.')}</p>
        <input ref={cameraInput} type="file" accept="image/jpeg,image/png" capture="environment" className="aux-visually-hidden" onChange={event => { void upload(event.target.files?.[0]); event.target.value = ''; }} aria-label={L('Prendre une photo du document')} disabled={uploading} />
        <input ref={smartInput} type="file" accept=".pdf,.png,.jpg,.jpeg" className="aux-visually-hidden" onChange={event => void recognizeFile(event.target.files?.[0])} aria-label={L('Importer un document à reconnaître')} disabled={uploading} />
        <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" className="aux-visually-hidden" onChange={event => void upload(event.target.files?.[0])} aria-label={L('Importer un document')} disabled={uploading} />
      </div>
      {proposal && <div className="dv-proposal" role="group" aria-label={L('Document à classer')}>
        <p role="status">{uploading && !rotating ? L('Envoi en cours…') : L('Fichier choisi — pas encore envoyé')}</p>
        {(proposal.mimeType === 'image/png' || proposal.mimeType === 'image/jpeg') && <>
          <img className="dv-picked-photo" src={`data:${proposal.mimeType};base64,${proposal.b64}`} alt={L('Aperçu de la photo choisie')} />
          <p>{L('Vérifie que les quatre coins sont visibles et que le texte se lit. Sinon, reprends la photo.')}</p>
          <button type="button" className="c5-btn secondary" disabled={uploading} onClick={() => void turnProposal()}><RotateCw size={16} aria-hidden />{L('Tourner la photo')}</button>
        </>}
        <p>{proposal.found ? <>{L('Document reconnu')} : <b>{L(proposal.found)}</b>. {L('Vérifie le nom et le classement avant d’enregistrer.')}</> : L('Écris le nom et choisis le classement.')}</p>
        <label>{L('Nom du document')}<input disabled={uploading} value={proposal.name} maxLength={170} onChange={e => setProposal({ ...proposal, name: e.target.value })} /></label>
        <label>{L('Classer dans')}<select disabled={uploading} value={proposal.category} onChange={e => setProposal({ ...proposal, category: e.target.value })}>{CATEGORIES.map(value => <option key={value} value={value}>{L(value)}</option>)}</select></label>
        <div className="dv-proposal-actions"><button type="button" className="c5-btn" disabled={uploading} onClick={() => void storeProposal()}>{uploading ? L('Envoi…') : L('Enregistrer dans le coffre')}</button><button type="button" className="c5-btn secondary" disabled={uploading} onClick={() => setProposal(null)}>{L('Annuler')}</button></div>
      </div>}
      <label className="dv-search"><Search size={17} aria-hidden /><input type="search" placeholder={L('Rechercher par nom, catégorie, mois…')} value={search} onChange={event => setSearch(event.target.value)} aria-label={L('Rechercher un document')} /></label>
      {documents.length > 0 && <div className="dv-chips" role="group" aria-label={L('Filtrer par catégorie')}>{categories.map(c => <button key={c} type="button" aria-pressed={category === c} className={category === c ? 'on' : ''} onClick={() => { setCategory(c); setSignedOnly(false); }}>{c === 'Tous' ? L('Tous les fichiers') : L(c)} <b>{counts[c] ?? 0}</b></button>)}</div>}

      {filtered.length ? <div className="dv-list">{paged.visible.map(document => {
        const Icon = document.mimeType.startsWith('image/') ? FileImage : document.mimeType === 'application/pdf' ? FileText : File;
        const st = statusOf(document); const older = olderOf(document.id);
        const pdf = document.mimeType === 'application/pdf'; const canSign = pdf && document.category !== 'Signés';
        return <article key={document.id} className={`dv-file st-${st.toLowerCase()}`}>
          <div className="dv-file-row">
            <span className={`dv-file-icon ${pdf ? 'is-pdf' : ''}`}><Icon size={21} /></span>
            <div className="dv-file-main">
              <button type="button" className="dv-file-name" title={L('Télécharger avec vérification d’intégrité')} disabled={downloading !== null} onClick={() => void download(document)}>{document.name}</button>
              <span className="dv-file-meta">{L(document.category)} · {sizeLabel(document.size)} · {dateLabel(document.createdAt)}{document.version > 1 ? ` · v${document.version}` : ''}</span>
              <span className={`dv-status st-${st.toLowerCase()}`} title={L(DOC_STATUS_HELP[st])}>{st === 'OFFICIAL_VERIFIED' ? <BadgeCheck size={13} /> : st === 'SIGNED' ? <FileSignature size={13} /> : null}{L(DOC_STATUS_LABEL[st])}</span>
            </div>
            <div className="dv-file-actions">
              {canSign && <button type="button" className="dv-act" onClick={() => setSigning(document)} aria-label={`${L('Signer')} ${document.name}`}><PenLine size={17} /><span>{L('Signer')}</span></button>}
              <button type="button" className="dv-act" disabled={downloading !== null} onClick={() => void download(document)} aria-label={`${L('Télécharger')} ${document.name}`}>{downloading === document.id ? <LoaderCircle size={17} className="one-r-spin" /> : <Download size={17} />}<span>{L('Télécharger')}</span></button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><button type="button" className="dv-act dv-more" aria-label={`${L('Plus d’actions')} · ${document.name}`}><MoreHorizontal size={18} /></button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="dv-menu">
                  <DropdownMenuItem onSelect={() => setSharing(document)}><Link2 size={15} />{L('Partage sécurisé')}</DropdownMenuItem>
                  {document.category === 'Signés' && <DropdownMenuItem onSelect={() => void showQr(document, 'verify')}><BadgeCheck size={15} />{L('QR code de vérification')}</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => void showQr(document)}><QrCode size={15} />{L('QR code de suivi')}</DropdownMenuItem>
                  {pdf && <DropdownMenuItem onSelect={() => setSeries(document)}><Users size={15} />{L('Signature en série')}</DropdownMenuItem>}
                  {older.length > 0 && <DropdownMenuItem onSelect={() => setHistory(history === document.id ? null : document.id)}><History size={15} />{L('Versions précédentes')} ({older.length})</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => setTracing(tracing === document.id ? null : document.id)}><History size={15} />{L('D’où vient ce document ?')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setExpanded(expanded === document.id ? null : document.id)}><ShieldCheck size={15} />{L('Empreinte SHA-256')}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          {history === document.id && <div className="dv-details"><strong><History size={15} />{L('Historique des versions')}</strong>{older.map(v => <div key={v.id} className="dv-version"><span>v{v.version} · {dateLabel(v.createdAt)} · {sizeLabel(v.size)}</span><button type="button" className="dv-link" disabled={downloading !== null} onClick={() => void download(v)}>{L('Télécharger')}</button><button type="button" className="dv-link" onClick={() => setSharing(v)}>{L('Partager')}</button></div>)}<p>{L('Chaque version est gardée telle quelle.')}</p><button type="button" className="dv-close" onClick={() => setHistory(null)} aria-label={L('Fermer')}><X size={15} /></button></div>}
          {qr?.id === document.id && <div className="dv-details dv-qr"><img src={qr.img} alt={`${qr.mode === 'verify' ? L('QR code de vérification') : L('QR code de suivi')} · ${document.name}`} width={150} height={150} /><div><p>{qr.mode === 'verify' ? L('Celui qui reçoit ce document scanne ce code pour voir qu’il est vrai et pas modifié. Le code est aussi sur la page de signature.') : L('Scanne ce code pour voir où en est le dossier. Il ne montre aucune donnée personnelle.')}</p><a href={qr.url} target="_blank" rel="noreferrer" className="dv-link">{qr.mode === 'verify' ? L('Ouvrir la vérification') : L('Ouvrir le suivi')}</a></div><button type="button" className="dv-close" onClick={() => setQr(null)} aria-label={L('Fermer')}><X size={15} /></button></div>}
          {tracing === document.id && <DocumentTrace businessId={business.id} document={document} onClose={() => setTracing(null)} />}
          {expanded === document.id && <div className="dv-details"><strong><ShieldCheck size={15} />{L('Empreinte SHA-256')}</strong><code>{document.checksum}</code><p>{L('Ce code unique sert à vérifier que le fichier n’a pas changé. Ajouter un fichier ne le rend pas officiel.')}</p><button type="button" className="dv-close" onClick={() => setExpanded(null)} aria-label={L('Fermer')}><X size={15} /></button></div>}
        </article>;
      })}<Pager page={paged.page} total={paged.total} onPage={paged.setPage} /></div> : <div className="dv-empty"><span><FolderOpen size={30} /></span><h3>{documents.length ? L('Aucun document correspondant') : L('Ton coffre attend ses premières pièces')}</h3><p>{documents.length ? L('Essaie un autre mot.') : L('Dépose un fichier ici ou choisis-le sur ton téléphone.')}</p>{documents.length ? <button type="button" className="c5-btn small secondary" onClick={() => { setCategory('Tous'); setSearch(''); setSignedOnly(false); }}>{L('Tous les fichiers')}</button> : <button type="button" className="c5-btn" onClick={pick} disabled={uploading}><UploadCloud size={16} />{L('Ajouter un document')}</button>}</div>}
      {dragging && <div className="dv-drop" aria-hidden><UploadCloud size={30} /><strong>{L('Dépose ton fichier ici')}</strong><span>{L('PDF, photo ou texte · 5 Mo maximum')}</span></div>}
    </div>
    <SharesList businessId={business.id} documents={documents} refreshKey={shareKey} />
    <ShareDialog businessId={business.id} document={sharing} onClose={() => setSharing(null)} onCreated={() => setShareKey(k => k + 1)} />
    <SeriesSignatureList businessId={business.id} refreshKey={seriesKey} />
    <SeriesSignDialog businessId={business.id} document={series} onClose={() => setSeries(null)} onCreated={() => setSeriesKey(k => k + 1)} />
    <SignatureDialog businessId={business.id} document={signing} defaultName="" onClose={() => setSigning(null)} onSigned={d => { setSigning(null); setSuccess(`Document signé : ${d.name}.`); onRefresh(); }} />
  </section>;
}
