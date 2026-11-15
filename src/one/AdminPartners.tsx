import { useCallback, useEffect, useState } from 'react';
import { Download, FileSignature } from 'lucide-react';
import { request } from './api';
import { countryName } from './countries';
import { PROFESSION_LABELS } from './PartnerView';
import { CONTRACT_STATUS_LABEL, type ContractStatus } from './partnerContract';
import { Button } from '@/components/ui/button';

type Contract = { status: ContractStatus; fileId: string | null; signedAt: string | null; signerName: string | null; countersignedAt: string | null };
type Item = { id: string; name: string; email: string; profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string | null; status: string; createdAt: string; contract?: Contract };
const STATUS: Record<string, string> = { PENDING: 'À vérifier', APPROVED: 'Actif', REJECTED: 'Refusé' };
const day = (iso: string | null) => iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso)) : '';

export function AdminPartners() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Item[]>('/v2/admin/partners').then(setItems).catch(e => { setItems([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); }); }, []);
  useEffect(load, [load]);
  async function act(id: string, path: string, body?: unknown) {
    setError(''); setBusy(id);
    try { await request(path, { method: 'POST', body: JSON.stringify(body ?? {}) }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Action impossible.'); }
    finally { setBusy(null); }
  }
  async function file(id: string) {
    setError('');
    try {
      const f = await request<{ contentBase64: string; mimeType: string; name: string }>(`/v2/admin/partners/contract-file/${id}`);
      const bin = atob(f.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mimeType })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
  }
  return <section className="one-panel pv-box">
    <h3>Partenaires professionnels</h3>
    <p className="pv-test-links">Tester l’inscription d’une agence, sans rien enregistrer : <a href="/partenaires?profession=gude_pme&pays=ci&test=1">GUDE-PME (Côte d’Ivoire)</a> · <a href="/partenaires?profession=agence_pme&pays=sn&test=1">Agence d’un autre pays</a> · <a href="/pays/ci?mode=signup&test=1">Création d’un compte seul</a></p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items === null ? <p>Chargement…</p> : items.length === 0 ? <p>Aucune candidature pour le moment.</p> :
      <div className="pv-list">{items.map(i => { const c = i.contract; const signed = c?.status === 'SIGNED' || c?.status === 'COUNTERSIGNED'; return <article key={i.id} className="pv-item">
        <div><strong>{i.organization}</strong> · {PROFESSION_LABELS[i.profession]} · {countryName(i.country)}<br /><small>{i.name} · {i.email} · {i.phone} · n° {i.registrationNumber}</small>{i.message && <p>{i.message}</p>}
          {c && <p className="pv-contract"><FileSignature size={14} aria-hidden /> Convention : <b>{CONTRACT_STATUS_LABEL[c.status]}</b>{c.signedAt ? ` · signée le ${day(c.signedAt)}${c.signerName ? ` par ${c.signerName}` : ''}` : ''}{c.countersignedAt ? ` · contresignée le ${day(c.countersignedAt)}` : ''}
            {c.fileId && <button type="button" className="dv-link" onClick={() => void file(c.fileId!)}><Download size={13} aria-hidden /> Télécharger</button>}</p>}</div>
        <div className="pv-actions"><span className={`pv-status pv-${i.status.toLowerCase()}`}>{STATUS[i.status]}</span>
          {i.status !== 'APPROVED' && <><label><input type="checkbox" checked={checked[i.id] === true} onChange={e => setChecked({ ...checked, [i.id]: e.target.checked })} /> Inscription ou agrément vérifié</label>
            <Button size="sm" disabled={!signed || busy === i.id} title={signed ? undefined : 'Le partenaire doit d’abord signer sa convention.'} onClick={() => act(i.id, `/v2/admin/partners/${i.id}`, { decision: 'APPROVED', verified: checked[i.id] === true })}>Activer et contresigner</Button></>}
          {i.status === 'APPROVED' && c?.status === 'SIGNED' && <Button size="sm" disabled={busy === i.id} onClick={() => act(i.id, `/v2/admin/partners/${i.id}/countersign`)}>Contresigner la convention</Button>}
          {i.status !== 'REJECTED' && <Button size="sm" variant="outline" disabled={busy === i.id} onClick={() => act(i.id, `/v2/admin/partners/${i.id}`, { decision: 'REJECTED' })}>{i.status === 'APPROVED' ? 'Retirer l’accès' : 'Refuser'}</Button>}
        </div>
      </article>; })}</div>}
  </section>;
}
