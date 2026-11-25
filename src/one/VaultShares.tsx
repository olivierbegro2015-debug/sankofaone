import { useEffect, useState, type FormEvent } from 'react';
import { reportLoadError } from './loadError';
import { Copy, Link2, X } from 'lucide-react';
import { request } from './api';
import { shareState, SHARE_MAX_DAYS, SHARE_MAX_DOWNLOADS, shareError } from './vault';
import type { DocumentItem } from './types';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';

interface Share { id: string; documentId: string; recipient: string; expiresAt: string; maxDownloads: number; downloadCount: number; revokedAt: string | null; lastAccessAt: string | null }
const STATES: Record<string, string> = { ACTIVE: 'Actif', EXPIRED: 'Expiré', REVOKED: 'Révoqué', EXHAUSTED: 'Épuisé' };

export function ShareDialog({ businessId, document, onClose, onCreated }: { businessId: string; document: DocumentItem | null; onClose: () => void; onCreated: () => void }) {
  const [recipient, setRecipient] = useState(''); const [days, setDays] = useState('7'); const [max, setMax] = useState('3');
  const [link, setLink] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { setRecipient(''); setLink(''); setErr(''); setDays('7'); setMax('3'); }, [document?.id]);
  if (!document) return null;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    const input = { recipient, days: Number(days), maxDownloads: Number(max) };
    const v = shareError(input); if (v) return setErr(v);
    setBusy(true);
    try { const r = await request<{ token: string }>(`/v2/businesses/${businessId}/documents/${document.id}/shares`, { method: 'POST', body: JSON.stringify(input) }); setLink(`${window.location.origin}/partage/${r.token}`); onCreated(); }
    catch (x) { setErr(x instanceof Error ? x.message : L('Partage impossible.')); } finally { setBusy(false); }
  };
  return <div className="one-r-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="one-r-dialog" role="dialog" aria-modal="true" aria-label={L('Partager un document')}>
      <header className="one-r-dialog-head"><div className="one-r-dialog-icon"><Link2 size={22} /></div><button className="one-r-icon" type="button" onClick={onClose} aria-label={L('Fermer')}><X size={20} /></button></header>
      <div className="one-r-dialog-title"><p className="one-r-kicker">{document.name} · v{document.version}</p><h2>{L('Partage sécurisé')}</h2><p>{L('Un lien personnel, limité dans le temps et en nombre de téléchargements. Tu peux le révoquer à tout moment.')}</p></div>
      {link ? <div className="one-r-form-grid"><label className="one-r-field one-r-full"><span>{L('Lien à transmettre au destinataire')}</span><input readOnly value={link} onFocus={e => e.currentTarget.select()} /></label>
        <div className="one-r-full" style={{ display: 'flex', gap: 8 }}><button className="one-r-btn one-r-primary" type="button" onClick={() => void navigator.clipboard?.writeText(link)}><Copy size={16} />{L('Copier le lien')}</button><button className="one-r-btn" type="button" onClick={onClose}>{L('Terminé')}</button></div>
        <p className="one-r-help one-r-full">{L('Ce lien ne sera plus affiché. Envoie-le uniquement au destinataire prévu.')}</p></div>
        : <form onSubmit={submit}><div className="one-r-form-grid">
          <label className="one-r-field one-r-full"><span>{L('Destinataire *')}</span><input value={recipient} onChange={e => setRecipient(e.target.value)} maxLength={120} placeholder={L('Ex. Maître Koné, notaire')} required /></label>
          <label className="one-r-field"><span>{L('Durée (jours)')}</span><input type="number" min={1} max={SHARE_MAX_DAYS} value={days} onChange={e => setDays(e.target.value)} /></label>
          <label className="one-r-field"><span>{L('Téléchargements maximum')}</span><input type="number" min={1} max={SHARE_MAX_DOWNLOADS} value={max} onChange={e => setMax(e.target.value)} /></label>
        </div>{err && <div className="one-r-error" role="alert">{err}</div>}
        <footer className="one-r-dialog-foot"><span /><div><button className="one-r-btn" type="button" onClick={onClose}>{L('Annuler')}</button><button className="one-r-btn one-r-primary" type="submit" disabled={busy}><Link2 size={16} />{busy ? L('Création…') : L('Créer le lien')}</button></div></footer></form>}
    </div>
  </div>;
}

export function SharesList({ businessId, documents, refreshKey }: { businessId: string; documents: DocumentItem[]; refreshKey: number }) {
  const [shares, setShares] = useState<Share[]>([]); const [err, setErr] = useState(''); const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setLoading(true); setFailed(false); setShares([]);
    request<Share[]>(`/v2/businesses/${businessId}/document-shares`).then(rows => {
      if (live) setShares(rows);
    }).catch(e => {
      if (live) { reportLoadError(e); setFailed(true); }
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [businessId, refreshKey, tick]);
  if (!shares.length && !loading && !failed) return null;
  const revoke = async (id: string) => { setErr(''); try { await request(`/v2/businesses/${businessId}/document-shares/${id}/revoke`, { method: 'POST', body: '{}' }); setTick(t => t + 1); } catch (x) { setErr(x instanceof Error ? x.message : L('Révocation impossible.')); } };
  return <div className="aux-panel" style={{ marginTop: 16 }}>
    <h3 style={{ margin: '0 0 8px' }}>{L('Partages sécurisés')}</h3>
    {loading && <p role="status">{L('Chargement…')}</p>}
    {failed && <div role="alert" className="aux-feedback aux-error">{L('Chargement impossible.')} <Button type="button" size="sm" variant="outline" onClick={() => setTick(t => t + 1)}>{L('Réessayer')}</Button></div>}
    {err && <div role="alert" className="aux-feedback aux-error">{err}</div>}
    <div className="aux-file-list">{shares.map(s => { const st = shareState(s); const doc = documents.find(d => d.id === s.documentId); return <article key={s.id} className="aux-file"><div className="aux-file-row"><div className="aux-file-icon"><Link2 size={20} /></div><div className="aux-file-info"><strong>{doc?.name ?? L('Document')}{doc ? ` · v${doc.version}` : ''}</strong><span>{s.recipient} <b>·</b> {s.downloadCount}/{s.maxDownloads} {L('téléchargements')} <b>·</b> {L("jusqu’au")} {new Date(s.expiresAt).toLocaleDateString('fr-FR')}</span></div><span className="aux-version">{L(STATES[st] ?? st)}</span>{st === 'ACTIVE' && <button className="aux-button" onClick={() => void revoke(s.id)}>{L('Révoquer')}</button>}</div></article>; })}</div>
  </div>;
}
