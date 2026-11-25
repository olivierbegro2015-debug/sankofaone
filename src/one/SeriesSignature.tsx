import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { Ban, Check, Copy, Plus, RefreshCw, Trash2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { request } from './api';
import { SIGNING_LINK_DAYS, linkState, signersError } from './signingFlow';
import type { DocumentItem } from './types';
import { L } from './appI18n';

type Link = { position: number; name: string; token: string };
type Req = { id: string; title: string; status: string; createdAt: string; signers: { position: number; name: string; email: string; status: string; signedAt: string | null; expiresAt?: string | null; revokedAt?: string | null }[] };
const linkUrl = (token: string) => `${window.location.origin}/signer/${token}`;

function LinkRow({ l }: { l: Link }) {
  const [copied, setCopied] = useState(false);
  return <li className="flex items-center gap-2 text-sm"><b>{l.position}.</b><span className="flex-1 truncate">{l.name}</span>
    <Button type="button" size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(linkUrl(l.token)); setCopied(true); }}>{copied ? <Check /> : <Copy />}{copied ? L('Copié') : L('Copier le lien')}</Button></li>;
}

/** Création d'une demande de signature en série (ordre, liens personnels). */
export function SeriesSignDialog({ businessId, document, onClose, onCreated }: { businessId: string; document: DocumentItem | null; onClose: () => void; onCreated: () => void }) {
  const [rows, setRows] = useState([{ name: '', email: '' }]);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { setRows([{ name: '', email: '' }]); setLinks(null); setErr(''); }, [document]);
  const set = (i: number, k: 'name' | 'email', v: string) => setRows(r => r.map((x, j) => j === i ? { ...x, [k]: v } : x));
  async function create() {
    const e = signersError(rows); if (e) return setErr(e);
    if (!document) return;
    setBusy(true); setErr('');
    try { const r = await request<{ links: Link[] }>(`/v2/businesses/${businessId}/documents/${document.id}/sign-requests`, { method: 'POST', body: JSON.stringify({ signers: rows }) }); setLinks(r.links); onCreated(); }
    catch (x) { setErr(x instanceof Error ? x.message : L('Création impossible.')); } finally { setBusy(false); }
  }
  return <Dialog open={Boolean(document)} onOpenChange={o => { if (!o) onClose(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>{L('Signature en série')}</DialogTitle><DialogDescription>{document?.name}</DialogDescription></DialogHeader>
      {links ? <>
        <p className="text-sm">{L('Envoie à chaque signataire son lien personnel (WhatsApp ou e-mail). Chacun signe à son tour, dans cet ordre.')}</p>
        <ul className="grid gap-2">{links.map(l => <LinkRow key={l.position} l={l} />)}</ul>
        <p className="text-xs text-muted-foreground">{L('Ces liens ne seront plus affichés. Tu pourras en générer un nouveau depuis le suivi des signatures.')} {L('Chaque lien marche')} {SIGNING_LINK_DAYS} {L('jours.')}</p>
        <Button onClick={onClose}>{L('Terminé')}</Button>
      </> : <>
        <p className="text-sm">{L('Ajoute les signataires dans l’ordre de signature.')}</p>
        <ol className="grid gap-2">{rows.map((r, i) => <li key={i} className="flex items-center gap-2"><b className="w-5 text-sm">{i + 1}.</b>
          <input aria-label={`${L('Nom du signataire')} ${i + 1}`} placeholder={L('Nom complet')} className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={r.name} onChange={e => set(i, 'name', e.target.value)} maxLength={120} />
          <input aria-label={`${L('E-mail du signataire')} ${i + 1}`} placeholder="email@exemple.com" type="email" className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={r.email} onChange={e => set(i, 'email', e.target.value)} maxLength={200} />
          {rows.length > 1 && <Button type="button" size="icon" variant="ghost" aria-label={L('Retirer')} onClick={() => setRows(x => x.filter((_, j) => j !== i))}><X /></Button>}</li>)}</ol>
        {rows.length < 10 && <Button type="button" variant="ghost" size="sm" onClick={() => setRows(x => [...x, { name: '', email: '' }])}><Plus />{L('Ajouter un signataire')}</Button>}
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button disabled={busy} onClick={() => void create()}><Users />{busy ? L('Création…') : L('Créer les liens de signature')}</Button>
      </>}
    </DialogContent>
  </Dialog>;
}

/** Suivi des demandes de signature en série. */
export function SeriesSignatureList({ businessId, refreshKey }: { businessId: string; refreshKey: number }) {
  const [reqs, setReqs] = useState<Req[]>([]); const [fresh, setFresh] = useState<Record<string, Link>>({}); const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const load = () => setTick(t => t + 1);
  useEffect(() => {
    let live = true;
    setLoading(true); setFailed(false); setReqs([]);
    request<Req[]>(`/v2/businesses/${businessId}/signature-requests`).then(rows => {
      if (live) setReqs(rows);
    }).catch(e => {
      if (live) { reportLoadError(e); setFailed(true); }
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [businessId, refreshKey, tick]);
  if (!reqs.length && !loading && !failed) return null;
  const relink = async (id: string, position: number) => { try { const l = await request<Link>(`/v2/businesses/${businessId}/signature-requests/${id}/relink`, { method: 'POST', body: JSON.stringify({ position }) }); setFresh(f => ({ ...f, [`${id}:${position}`]: l })); } catch (x) { setErr(x instanceof Error ? x.message : ''); } };
  const revoke = async (id: string, position: number) => { if (!window.confirm(L('Retirer ce lien ? Il ne marchera plus. Tu pourras en créer un nouveau.'))) return; try { await request(`/v2/businesses/${businessId}/signature-requests/${id}/revoke`, { method: 'POST', body: JSON.stringify({ position }) }); setFresh(f => { const n = { ...f }; delete n[`${id}:${position}`]; return n; }); load(); } catch (x) { setErr(x instanceof Error ? x.message : ''); } };
  const cancel = async (id: string) => { if (!window.confirm(L('Annuler cette demande de signature ?'))) return; try { await request(`/v2/businesses/${businessId}/signature-requests/${id}/cancel`, { method: 'POST', body: '{}' }); load(); } catch (x) { setErr(x instanceof Error ? x.message : ''); } };
  const label: Record<string, string> = { PENDING: 'En cours', COMPLETED: 'Toutes les signatures réunies', CANCELLED: 'Annulée' };
  return <section className="aux-panel" aria-label={L('Signatures en série')} style={{ marginTop: 16, padding: 16 }}>
    <h3 style={{ marginBottom: 8 }}>{L('Signatures en série')}</h3>
    {loading && <p role="status">{L('Chargement…')}</p>}
    {failed && <p role="alert" className="text-sm text-destructive">{L('Chargement impossible.')} <Button type="button" size="sm" variant="outline" onClick={load}>{L('Réessayer')}</Button></p>}
    {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
    <ul className="grid gap-3">{reqs.map(r => { const next = r.signers.find(s => s.status === 'WAITING'); return <li key={r.id} className="rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center gap-2"><strong className="flex-1">{r.title}</strong><em className="text-sm">{L(label[r.status] ?? r.status)} · {r.signers.filter(s => s.status === 'SIGNED').length}/{r.signers.length}</em>
        {r.status === 'PENDING' && <Button size="sm" variant="ghost" onClick={() => void cancel(r.id)}><Trash2 />{L('Annuler')}</Button>}</div>
      <ol className="mt-2 grid gap-1 text-sm">{r.signers.map(s => { const f = fresh[`${r.id}:${s.position}`]; return <li key={s.position} className="flex flex-wrap items-center gap-2">
        <span>{s.status === 'SIGNED' ? '✓' : s === next ? '→' : '·'}</span><span className="flex-1">{s.position}. {s.name} <small className="text-muted-foreground">{s.email}</small></span>
        {s.status === 'SIGNED' ? <small>{L('Signé le')} {s.signedAt ? new Date(s.signedAt).toLocaleDateString() : '—'}</small> : r.status === 'PENDING' && <>
          {linkState(s) === 'REVOKED' ? <small className="text-muted-foreground">{L('Lien retiré')}</small> : linkState(s) === 'EXPIRED' ? <small className="text-muted-foreground">{L('Lien expiré')}</small> : s.expiresAt ? <small className="text-muted-foreground">{L('Lien valable jusqu’au')} {new Date(s.expiresAt).toLocaleDateString()}</small> : null}
          {f ? <LinkRow l={f} /> : <Button size="sm" variant="outline" onClick={() => void relink(r.id, s.position)}><RefreshCw />{s === next ? L('Relancer : nouveau lien') : L('Nouveau lien')}</Button>}
          {linkState(s) === 'ACTIVE' && <Button size="sm" variant="ghost" onClick={() => void revoke(r.id, s.position)}><Ban />{L('Retirer le lien')}</Button>}
        </>}
      </li>; })}</ol>
    </li>; })}</ul>
  </section>;
}
