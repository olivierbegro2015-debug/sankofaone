import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, FileSignature, FlaskConical } from 'lucide-react';
import { request, setDemoRoute } from './api';
import { countryName } from './countries';
import { PROFESSION_LABELS, PartnerView } from './PartnerView';
import { PARTNER_DEMO_PROFESSIONS, PARTNER_DEMO_REFUSED, demoCountry, partnerDemoRoute } from './partnerDemo';
import { CountrySearchSelect } from './CountrySearchSelect';
import './agencyDesk.css';
import { CONTRACT_STATUS_LABEL, type ContractStatus } from './partnerContract';
import { Button } from '@/components/ui/button';
import { AdminPartnerCommissions } from './AdminPartnerCommissions';
import { PartnerCiVerification } from './PartnerCiVerification';
import { currentPartnerVerification } from './partnerVerification';

type Contract = { status: ContractStatus; fileId: string | null; signedAt: string | null; signerName: string | null; countersignedAt: string | null };
type Item = { id: string; name: string; email: string; profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string | null; status: string; createdAt: string; contract?: Contract; verification?: unknown };
const STATUS: Record<string, string> = { PENDING: 'À vérifier', APPROVED: 'Actif', REJECTED: 'Refusé' };
const day = (iso: string | null) => iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso)) : '';

export function AdminPartners() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [ciOnly, setCiOnly] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Item[]>('/v2/admin/partners').then(setItems).catch(e => { setItems([]); setError(e instanceof Error ? e.message : 'Chargement impossible.'); }); }, []);
  useEffect(load, [load]);
  // Visite en mode test d'un espace partenaire : la route locale est posée avant l'affichage, et retirée en quittant.
  const [demo, setDemo] = useState<{ profession: string; country: string } | null>(null);
  const [demoNote, setDemoNote] = useState('');
  const openDemo = (profession: string, country: string) => { const c = demoCountry(profession, country); setDemoRoute(partnerDemoRoute(profession, c)); setDemoNote(''); setDemo({ profession, country: c }); };
  const closeDemo = () => { setDemoRoute(null); setDemo(null); };
  useEffect(() => () => setDemoRoute(null), []);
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
  if (demo) return <div className="pv-box">
    <div className="gd-demo" role="status"><FlaskConical size={18} aria-hidden /><span><strong>Mode test</strong> · Données d’exemple. Rien n’est enregistré et rien n’est envoyé.</span>
      <label className="c5-field">Voir l’espace comme<select className="c5-input" value={demo.profession} onChange={e => openDemo(e.target.value, demo.country)}>{PARTNER_DEMO_PROFESSIONS.map(p => <option key={p} value={p}>{PROFESSION_LABELS[p]}</option>)}</select></label>
      <label className="c5-field">Pays<CountrySearchSelect kind="operating" label="Pays" value={demo.country} onChange={c => openDemo(demo.profession, c)} /></label>
      <button type="button" className="c5-btn secondary small" onClick={closeDemo}><ArrowLeft size={15} />Quitter le mode test</button></div>
    {demoNote && <p role="alert" className="pv-error">{demoNote}</p>}
    <PartnerView key={`${demo.profession}-${demo.country}`} onCreateClient={() => setDemoNote(PARTNER_DEMO_REFUSED)} onOpenClient={() => setDemoNote('Mode test : les entreprises d’exemple ne s’ouvrent pas.')} />
  </div>;
  return <><section className="one-panel pv-box">
    <h3>Partenaires professionnels</h3>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={ciOnly} onChange={e => setCiOnly(e.target.checked)} />Côte d’Ivoire seulement</label>
    <p><button type="button" className="c5-btn small" onClick={() => openDemo('agence_voyage', 'CI')}><FlaskConical size={15} aria-hidden />Visiter un espace partenaire en mode test</button></p>
    <p className="pv-test-links">Tester l’inscription d’une agence, sans rien enregistrer : <a href="/partenaires?profession=gude_pme&pays=ci&test=1">GUDE-PME (Côte d’Ivoire)</a> · <a href="/partenaires?profession=cepici&pays=ci&test=1">CEPICI (Côte d’Ivoire)</a> · <a href="/partenaires?profession=agence_pme&pays=sn&test=1">Agence d’un autre pays</a> · <a href="/pays/ci?mode=signup&test=1">Création d’un compte seul</a></p>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {items === null ? <p>Chargement…</p> : items.filter(i => !ciOnly || i.country === 'CI').length === 0 ? <p>{ciOnly ? 'Aucune candidature en Côte d’Ivoire pour le moment.' : 'Aucune candidature pour le moment.'} <a href="/partenaires?pays=ci">Ouvrir le parcours partenaire</a></p> :
      <div className="pv-list">{items.filter(i => !ciOnly || i.country === 'CI').map(i => { const c = i.contract; const signed = c?.status === 'SIGNED' || c?.status === 'COUNTERSIGNED'; const identity = { ...i, registration_number: i.registrationNumber }; const verified = i.country === 'CI' ? Boolean(currentPartnerVerification(identity, i.verification)) : checked[i.id] === true; return <article key={i.id} className="pv-item">
        <div><strong>{i.organization}</strong> · {PROFESSION_LABELS[i.profession]} · {countryName(i.country)}<br /><small>{i.name} · {i.email} · {i.phone} · n° {i.registrationNumber}</small>{i.message && <p>{i.message}</p>}
          {c && <p className="pv-contract"><FileSignature size={14} aria-hidden /> Convention : <b>{CONTRACT_STATUS_LABEL[c.status]}</b>{c.signedAt ? ` · signée le ${day(c.signedAt)}${c.signerName ? ` par ${c.signerName}` : ''}` : ''}{c.countersignedAt ? ` · contresignée le ${day(c.countersignedAt)}` : ''}
            {c.fileId && <button type="button" className="dv-link" onClick={() => { if (c.fileId) void file(c.fileId); }}><Download size={13} aria-hidden /> Télécharger</button>}</p>}</div>
        <PartnerCiVerification key={`${i.id}:${JSON.stringify(i.verification)}`} app={identity} busy={busy === i.id} onSaved={load} />
        <div className="pv-actions"><span className={`pv-status pv-${i.status.toLowerCase()}`}>{STATUS[i.status]}</span>
          {i.status !== 'APPROVED' && <>{i.country !== 'CI' && <label><input type="checkbox" checked={checked[i.id] === true} onChange={e => setChecked({ ...checked, [i.id]: e.target.checked })} /> Inscription ou agrément vérifié</label>}
            <Button size="sm" disabled={!signed || !verified || busy === i.id} title={signed ? undefined : 'Le partenaire doit d’abord signer sa convention.'} onClick={() => act(i.id, `/v2/admin/partners/${i.id}`, { decision: 'APPROVED', verified })}>Activer et contresigner</Button></>}
          {i.status === 'APPROVED' && c?.status === 'SIGNED' && <Button size="sm" disabled={busy === i.id} onClick={() => act(i.id, `/v2/admin/partners/${i.id}/countersign`)}>Contresigner la convention</Button>}
          {i.status !== 'REJECTED' && <Button size="sm" variant="outline" disabled={busy === i.id} onClick={() => act(i.id, `/v2/admin/partners/${i.id}`, { decision: 'REJECTED' })}>{i.status === 'APPROVED' ? 'Retirer l’accès' : 'Refuser'}</Button>}
        </div>
      </article>; })}</div>}
  </section>
  <AdminPartnerCommissions /></>;
}
