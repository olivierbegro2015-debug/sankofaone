// Owner side: allow or withdraw a partner application's access to this business through the SANKOFA ONE API.
import '@/one/apiTerms';
import { reportLoadError } from './loadError';
import { useEffect, useState } from 'react';
import { Plug, Trash2 } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { API_FAMILIES, scopeLabel } from './apiAccess';
import { Button } from '@/components/ui/button';

type Grant = { id: string; scopes: string[]; createdAt: string; app: { publicId: string; name: string; family: string; status: string } | null };
type Preview = { publicId: string; name: string; family: string; scopes: string[]; countryAllowed: boolean };
const familyLabel = (f: string) => API_FAMILIES.find(([id]) => id === f)?.[1] ?? f;

export function ConnectedApps({ businessId }: { businessId: string }) {
  const base = `/v2/businesses/${businessId}/api-grants`;
  const [list, setList] = useState<Grant[]>([]);
  const [appId, setAppId] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => request<Grant[]>(base).then(setList).catch(e => { reportLoadError(e); setList([]); });
  useEffect(() => { void load(); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function run(task: () => Promise<void>) { setBusy(true); setError(''); try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); } finally { setBusy(false); } }
  const find = () => run(async () => { const p = await request<Preview>(`${base}/preview/${encodeURIComponent(appId.trim())}`); setPreview(p); setChosen(p.scopes); setConsent(false); });
  const give = () => run(async () => { if (!preview) return; await request(base, { method: 'POST', body: JSON.stringify({ app: preview.publicId, scopes: chosen, consent }) }); setPreview(null); setAppId(''); await load(); });
  const revoke = (g: Grant) => run(async () => { await request(`${base}/${g.id}`, { method: 'DELETE' }); await load(); });
  return <div className="aux-panel aux-padded">
    <div className="aux-section-title"><Plug size={20} /><h3>{L('Applications connectées')}</h3></div>
    <p className="aux-small-copy">{L('Une application partenaire (banque, comptable, assurance, place de marché…) peut lire l’état de tes démarches seulement si tu l’autorises ici. Tu peux retirer cet accès à tout moment. Elle ne peut ni modifier, ni signer, ni payer à ta place.')}</p>
    {list.length > 0 && <ul className="aux-business-list">{list.map(g => <li key={g.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
      <span><strong>{g.app?.name ?? '—'}</strong> · {L(familyLabel(g.app?.family ?? ''))}<br /><small>{g.scopes.map(s => L(scopeLabel(s))).join(' · ')} · {L('depuis le')} {new Date(g.createdAt).toLocaleDateString('fr-FR')}</small></span>
      <Button size="sm" variant="outline" disabled={busy} aria-label={`${L('Retirer l’accès de')} ${g.app?.name ?? ''}`} onClick={() => { if (confirm(L('Retirer l’accès de cette application ?'))) revoke(g); }}><Trash2 size={14} />{L('Retirer')}</Button>
    </li>)}</ul>}
    {!preview ? <form className="aux-form" onSubmit={e => { e.preventDefault(); find(); }}>
      <label>{L('Identifiant de l’application')}<input required pattern="app_[a-z0-9]{10}" maxLength={14} value={appId} onChange={e => setAppId(e.target.value.trim().toLowerCase())} placeholder="app_xxxxxxxxxx" /></label>
      <p className="aux-small-copy">{L('L’application partenaire te communique cet identifiant. Ne donne jamais ton mot de passe ni tes codes à une application.')}</p>
      {error && <p role="alert" className="pv-error">{error}</p>}
      <Button type="submit" disabled={busy}>{L('Vérifier l’application')}</Button>
    </form> : <div className="aux-form">
      <p><strong>{preview.name}</strong> · {L(familyLabel(preview.family))}</p>
      {!preview.countryAllowed ? <p className="pv-error">{L('Cette application n’est pas ouverte pour le pays de ton entreprise.')}</p> : <>
        <fieldset><legend>{L('Ce que tu acceptes de partager')}</legend>{preview.scopes.map(s => <label key={s} style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={chosen.includes(s)} onChange={e => setChosen(c => e.target.checked ? [...c, s] : c.filter(x => x !== s))} />{L(scopeLabel(s))}</label>)}</fieldset>
        <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />{L('J’autorise cette application à lire ces informations de mon entreprise, jusqu’à ce que je retire l’accès.')}</label>
      </>}
      {error && <p role="alert" className="pv-error">{error}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button type="button" disabled={busy || !preview.countryAllowed || !consent || !chosen.length} onClick={give}>{L('Autoriser')}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setPreview(null)}>{L('Annuler')}</Button>
      </div>
    </div>}
  </div>;
}
