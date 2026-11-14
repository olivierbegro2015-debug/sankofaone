// @ts-nocheck -- ported from the original codebase, which used a looser TypeScript config
import { DOC_STATUS_HELP, DOC_STATUS_LABEL, documentStatus, officialDocumentIds } from './documentStatus';
import { useRef, useState } from 'react';
import { QrCode, CheckCircle2, Download, PenLine, File, FileImage, FileText, FolderOpen, Search, ShieldCheck, UploadCloud, X } from 'lucide-react';
import { request } from './api';
import type { Business, DocumentItem } from './types';
import './auxiliary.css';
import { SignatureDialog } from './SignatureDialog';
import { SeriesSignDialog, SeriesSignatureList } from './SeriesSignature';
import { Users } from 'lucide-react';
import { getTrackingLink } from './tracking.functions';
import QRCode from 'qrcode';
import { L, appLocale } from './appI18n';
import { groupVersions, matchesSearch } from './vault';
import { documentsToSign } from './signQueue';
import { ShareDialog, SharesList } from './VaultShares';
import { Pager, usePaged } from './Pager';
import { Link2, History } from 'lucide-react';

const CATEGORIES = ['Identité', 'Entreprise', 'Comptabilité', 'Juridique', 'Financier', 'Fiscal', 'Financement', 'Autre'];
const LIMIT = 5 * 1024 * 1024;
const MIMES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', txt: 'text/plain' };
const sizeLabel = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} Ko` : `${(size / 1024 / 1024).toFixed(1)} Mo`;
const dateLabel = (date: string) => new Date(date).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('La lecture du fichier a échoué. Réessaie avec un autre fichier.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(file);
  });
}

export function DocumentsView({ business, documents, records = [], onRefresh }: { business: Business; documents: DocumentItem[]; records?: RecordItem[]; onRefresh: () => void }) {
  const official = officialDocumentIds(records);
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Tous');
  const [uploadCategory, setUploadCategory] = useState('Entreprise');
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [qr, setQr] = useState<{ id: string; url: string; img: string } | null>(null);
  async function showQr(document: DocumentItem) {
    if (qr?.id === document.id) { setQr(null); return; }
    try { const { url } = await getTrackingLink({ data: { documentId: document.id } }); setQr({ id: document.id, url, img: await QRCode.toDataURL(url, { margin: 1, width: 180 }) }); } catch (e) { setError((e as Error).message); }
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
  const groups = groupVersions(documents).filter(g => [g.latest, ...g.older].some(d => (category === 'Tous' || d.category === category) && matchesSearch(d, search, L(d.category))));
  const filtered = groups.map(g => g.latest);
  const toSign = documentsToSign(documents);
  const paged = usePaged(filtered, `${category}|${search}`);
  const olderOf = (id: string) => groups.find(g => g.latest.id === id)?.older ?? [];

  async function upload(file?: File) {
    if (!file || uploading) return;
    setError(''); setSuccess('');
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const mimeType = file.type || MIMES[extension];
    if (!Object.values(MIMES).includes(mimeType)) { setError('Choisis un document PDF, PNG, JPEG ou texte.'); return; }
    if (!file.size || file.size > LIMIT) { setError('Le fichier doit contenir des données et ne pas dépasser 5 Mo.'); return; }
    setUploading(true);
    try {
      await request(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name, category: uploadCategory, mimeType, contentBase64: await fileBase64(file) }) });
      setSuccess(`${file.name} a été ajouté au coffre. L’ajout d’une pièce ne constitue pas une validation officielle.`);
      onRefresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : L("Le document n’a pas pu être enregistré.")); }
    finally { setUploading(false); if (input.current) input.current.value = ''; }
  }

  async function download(document: DocumentItem) {
    setDownloading(document.id); setError(''); setSuccess('');
    try {
      const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/businesses/${business.id}/documents/${document.id}/download`);
      const binary = atob(file.contentBase64); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: file.mimeType });
      if (!globalThis.crypto?.subtle) throw new Error('La vérification du document nécessite une connexion sécurisée à l’application.');
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      if (hash !== document.checksum) throw new Error('L’empreinte du document ne correspond pas. Le téléchargement a été interrompu.');
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement('a');
      link.href = url; link.download = document.name;
      window.document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSuccess(`Intégrité vérifiée : ${document.name}.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : L("Le téléchargement a échoué.")); }
    finally { setDownloading(null); }
  }

  return <section className="aux-documents">
    <div className="aux-heading"><div><span className="aux-eyebrow">DOCUMENTS · {business.name}</span><h2>{L("Ton coffre documentaire")}</h2><p>{L("Les pièces de ton entreprise, réunies au même endroit.")}</p></div><span className="aux-count"><FolderOpen size={16} />{documents.length} document{documents.length > 1 ? 's' : ''}</span></div>
    <div className="aux-vault-banner"><span><ShieldCheck size={15} />{L("ESPACE SÉCURISÉ")}</span><h3>{L("Tes documents. Disponibles. À tout moment.")}</h3><p>{L("Empreinte SHA-256 vérifiée à chaque téléchargement, versions originales conservées.")}</p></div>
    <div className={`aux-upload ${dragging ? 'is-dragging' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); if (!uploading) void upload(event.dataTransfer.files[0]); }}>
      <div className="aux-upload-icon"><UploadCloud size={25} /></div>
      <div className="aux-upload-copy"><h3>{uploading ? L("Enregistrement en cours…") : L("Ajoute une pièce à ton coffre")}</h3><p>{L("Glisse un fichier ici ou sélectionne-le sur ton appareil.")}</p><small>{L("PDF, PNG, JPEG ou TXT · 5 Mo maximum · Version originale conservée")}</small></div>
      <div className="aux-upload-actions"><label htmlFor="document-category">{L("Classer dans")}</label><select id="document-category" value={uploadCategory} onChange={event => setUploadCategory(event.target.value)} disabled={uploading}>{CATEGORIES.map(value => <option key={value} value={value}>{L(value)}</option>)}</select><button className="aux-button aux-primary" onClick={() => input.current?.click()} disabled={uploading}><UploadCloud size={16} />{uploading ? L("Envoi…") : L("Choisir un fichier")}</button></div>
      <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" className="aux-visually-hidden" onChange={event => void upload(event.target.files?.[0])} aria-label={L("Importer un document")} disabled={uploading} />
    </div>
    {error && <div role="alert" className="aux-feedback aux-error">{error}<button onClick={() => setError('')} aria-label={L("Fermer le message")}><X size={15} /></button></div>}
    {success && <div role="status" className="aux-feedback aux-success"><CheckCircle2 size={17} /><span>{success}</span></div>}
    {toSign.length > 0 && <div className="aux-panel aux-to-sign" id="a-signer" aria-labelledby="aux-to-sign-title">
      <div className="aux-to-sign-head"><PenLine size={18} /><div><h3 id="aux-to-sign-title">{L("À signer")} · {toSign.length}</h3><p>{L("Tes documents de création sont remplis. Relis chacun puis signe-le électroniquement : une copie signée est ajoutée, l’original reste intact.")}</p></div></div>
      <ul className="aux-to-sign-list">{toSign.map(d => <li key={d.id}><span>{d.name.replace(/\.pdf$/i, '')}</span><span className="aux-to-sign-actions"><button type="button" className="aux-button" disabled={downloading !== null} onClick={() => void download(d)}><Download size={15} />{L("Relire")}</button><button type="button" className="aux-button aux-primary" onClick={() => setSigning(d)}><PenLine size={15} />{L("Signer")}</button></span></li>)}</ul>
    </div>}
    <div className="aux-panel">
      <div className="aux-toolbar"><label className="aux-search"><Search size={17} /><input placeholder={L("Rechercher par nom, catégorie, mois…")} value={search} onChange={event => setSearch(event.target.value)} aria-label={L("Rechercher un document")} /></label></div>
      <div className="aux-chips" role="group" aria-label={L("Filtrer par catégorie")}>{['Tous', ...Array.from(new Set(documents.map(d => d.category))).sort((a, b) => a.localeCompare(b, 'fr'))].map(c => <button key={c} type="button" aria-pressed={category === c} className={category === c ? 'is-active' : ''} onClick={() => setCategory(c)}>{c === 'Tous' ? L("Tous les fichiers") : L(c)} <small>{c === 'Tous' ? documents.length : documents.filter(d => d.category === c).length}</small></button>)}</div>
      {filtered.length ? <div className="aux-file-list">{paged.visible.map(document => {
        const Icon = document.mimeType.startsWith('image/') ? FileImage : document.mimeType === 'application/pdf' ? FileText : File;
        return <article key={document.id} className="aux-file"><div className="aux-file-row"><div className={`aux-file-icon ${document.mimeType === 'application/pdf' ? 'is-pdf' : ''}`}><Icon size={22} /></div><div className="aux-file-info"><button className="aux-text-button aux-file-name" onClick={() => setExpanded(expanded === document.id ? null : document.id)} aria-expanded={expanded === document.id}>{document.name}</button><span>{L(document.category)} <b>·</b> {sizeLabel(document.size)} <b>·</b> Ajouté le {dateLabel(document.createdAt)}</span>{(() => { const st = documentStatus(document, official); return <span className={`aux-doc-status st-${st.toLowerCase()}`} title={L(DOC_STATUS_HELP[st])}>{L(DOC_STATUS_LABEL[st])}</span>; })()}</div><span className="aux-version">v{document.version}</span>{olderOf(document.id).length > 0 && <button className="aux-icon-button" title={L("Versions précédentes")} aria-label={`Versions précédentes de ${document.name}`} aria-expanded={history === document.id} onClick={() => setHistory(history === document.id ? null : document.id)}><History size={18} /></button>}<button className="aux-icon-button" title={L("Partage sécurisé")} aria-label={`Partager ${document.name}`} onClick={() => setSharing(document)}><Link2 size={18} /></button><button className="aux-icon-button" title={L("Télécharger avec vérification d’intégrité")} aria-label={`Télécharger ${document.name}`} disabled={downloading !== null} onClick={() => void download(document)}><Download size={18} /></button><button className="aux-icon-button" title={L("QR code de suivi")} aria-label={`QR code de suivi ${document.name}`} onClick={() => void showQr(document)}><QrCode size={18} /></button>{document.mimeType === 'application/pdf' && document.category !== 'Signés' && <button className="aux-icon-button" title={L("Signer électroniquement")} aria-label={`Signer ${document.name}`} onClick={() => setSigning(document)}><PenLine size={18} /></button>}{document.mimeType === 'application/pdf' && <button className="aux-icon-button" title={L("Signature en série")} aria-label={`Signature en série ${document.name}`} onClick={() => setSeries(document)}><Users size={18} /></button>}</div>{history === document.id && <div className="aux-file-details"><div><History size={15} /><strong>{L("Historique des versions")}</strong></div>{olderOf(document.id).map(v => <div key={v.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span>v{v.version} · {dateLabel(v.createdAt)} · {sizeLabel(v.size)}</span><button className="aux-text-button" onClick={() => void download(v)}>{L("Télécharger")}</button><button className="aux-text-button" onClick={() => setSharing(v)}>{L("Partager")}</button></div>)}<p>{L("Chaque version est conservée telle quelle et ne peut pas être modifiée.")}</p></div>}{qr?.id === document.id && <div className="aux-file-details"><img src={qr.img} alt={`QR code de suivi de ${document.name}`} width={180} height={180} /><p>{L("Scanne ce QR code pour voir le statut du dossier. Le lien est signé et ne montre aucune donnée personnelle.")}</p><a href={qr.url} target="_blank" rel="noreferrer">{L("Ouvrir le suivi")}</a></div>}{expanded === document.id && <div className="aux-file-details"><div><ShieldCheck size={15} /><strong>{L("Empreinte SHA-256")}</strong></div><code>{document.checksum}</code><p>{L("Cette empreinte identifie le contenu conservé. Elle est comparée au fichier à chaque téléchargement. Aucun statut de validité juridique n’est déduit de l’ajout.")}</p></div>}</article>;
      })}<Pager page={paged.page} total={paged.total} onPage={paged.setPage} /></div> : <div className="aux-empty"><FolderOpen size={33} /><h3>{documents.length ? L("Aucun document correspondant") : L("Ton coffre attend ses premières pièces")}</h3><p>{documents.length ? L("Essaie un autre terme ou une autre catégorie.") : L("Ajoute tes justificatifs pour préparer tes démarches et ton dossier financier.")}</p>{!documents.length && <button className="aux-button" onClick={() => input.current?.click()} disabled={uploading}>{L("Ajouter un document")}</button>}</div>}
      <div className="aux-panel-foot"><ShieldCheck size={15} /><span>{L("Documents rattachés à l’entreprise active. Les accès et téléchargements sont journalisés.")}</span></div>
    </div>
    <SharesList businessId={business.id} documents={documents} refreshKey={shareKey} />
    <ShareDialog businessId={business.id} document={sharing} onClose={() => setSharing(null)} onCreated={() => setShareKey(k => k + 1)} />
    <SeriesSignatureList businessId={business.id} refreshKey={seriesKey} />
    <SeriesSignDialog businessId={business.id} document={series} onClose={() => setSeries(null)} onCreated={() => setSeriesKey(k => k + 1)} />
    <SignatureDialog businessId={business.id} document={signing} defaultName="" onClose={() => setSigning(null)} onSigned={d => { setSigning(null); setSuccess(`Document signé : ${d.name}.`); onRefresh(); }} />
  </section>;
}
