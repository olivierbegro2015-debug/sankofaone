// Partner space › API: the approved partner's own applications (status, usage, key rotation) and access requests.
import '@/one/lot12Terms';
import '@/one/apiTerms';
import { useEffect, useState } from 'react';
import { Copy, KeyRound, Plug } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { API_FAMILIES, API_SCOPES, scopeLabel } from './apiAccess';
import { Button } from '@/components/ui/button';
import { CountrySearchSelect } from './CountrySearchSelect';

type App = { publicId: string; name: string; family: string; countries: string[]; scopes: string[]; keyPrefix: string; status: string; lastUsedAt: string | null; grants: number; calls30d: number; errors30d: number; submissions: Record<string, number> };
type Req = { id: string; appName: string; family: string; scopes: string[]; status: string; reviewNote: string; createdAt: string };
const REQ_STATUS: Record<string, string> = { PENDING: 'En cours d’examen', APPROVED: 'Approuvée', REFUSED: 'Refusée', WITHDRAWN: 'Retirée' };

export function PartnerApi({ country }: { country: string }) {
  const [data, setData] = useState<{ apps: App[]; requests: Req[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState<{ app: string; key: string } | null>(null);
  const [form, setForm] = useState({ appName: '', family: 'PARTNER', useCase: '', scopes: ['catalog:read'] as string[], countries: [country] });
  const load = async () => {
    setLoading(true); setError('');
    try { setData(await request<{ apps: App[]; requests: Req[] }>('/v2/partner/api', { fresh: true })); }
    catch (e) { setError(e instanceof Error ? e.message : L('Chargement impossible.')); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  async function run(task: () => Promise<void>) { setBusy(true); setError(''); try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); } finally { setBusy(false); } }
  const rotate = (a: App) => run(async () => {
    if (!confirm(L('Générer une nouvelle clé ? L’ancienne cessera de fonctionner immédiatement.'))) return;
    const r = await request<{ apiKey: string }>(`/v2/partner/api/apps/${a.publicId}`, { method: 'POST', body: JSON.stringify({ action: 'rotate', confirm: true }) });
    setKey({ app: a.name, key: r.apiKey }); await load();
  });
  const submit = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { await request('/v2/partner/api/request', { method: 'POST', body: JSON.stringify(form) }); setForm(f => ({ ...f, appName: '', useCase: '' })); await load(); }); };
  const pending = data?.requests.some(r => r.status === 'PENDING');
  return <section className="one-panel pv-box">
    <h3><Plug size={22} /> {L('API partenaire')}</h3>
    <p>{L('Branche l’application de ton cabinet sur SANKOFA ONE : lire l’état des démarches de tes clients (avec leur accord), recevoir des alertes signées, envoyer des prospects ou des dossiers à préparer. Aucun dépôt officiel n’est jamais déclenché par l’API.')} <a href="/developpeurs" target="_blank" rel="noreferrer">{L('Documentation')} ↗</a></p>
    {key && <div className="pv-note" role="status"><p><KeyRound size={16} /> {L('Nouvelle clé pour')} <strong>{key.app}</strong> — {L('copie-la maintenant : elle ne sera plus jamais affichée.')}</p><code style={{ wordBreak: 'break-all' }}>{key.key}</code> <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(key.key); }}><Copy size={14} />{L('Copier')}</Button> <Button size="sm" variant="ghost" onClick={() => setKey(null)}>{L('J’ai copié la clé')}</Button></div>}
    {!data ? loading ? <p role="status">{L('Chargement…')}</p> : <Button variant="outline" onClick={() => void load()}>{L('Réessayer')}</Button> : <>
      {data.apps.length > 0 ? <ul className="aux-business-list">{data.apps.map(a => <li key={a.publicId}>
        <strong>{a.name}</strong> · <code>{a.publicId}</code> · {L(a.status === 'ACTIVE' ? 'Active' : 'Révoquée')}<br />
        <small>{a.scopes.map(s => L(scopeLabel(s))).join(' · ')}</small><br />
        <small>{L('Clients ayant donné leur accord')} : {a.grants} · {L('Appels sur 30 jours')} : {a.calls30d} ({L('erreurs')} : {a.errors30d}) · {L('Dernier usage')} : {a.lastUsedAt ? new Date(a.lastUsedAt).toLocaleDateString(appLocale()) : '—'} · {L('Clé')} sk1_{a.keyPrefix}_…</small>
        {a.status === 'ACTIVE' && <div><Button size="sm" variant="outline" disabled={busy} onClick={() => rotate(a)}><KeyRound size={14} />{L('Générer une nouvelle clé')}</Button></div>}
      </li>)}</ul> : <p className="pv-note">{L('Aucune application active pour l’instant. Fais une demande ci-dessous : l’équipe Legalis Africa vérifie l’usage et, pour les données de personnes, la convention signée.')}</p>}
      {data.requests.length > 0 && <details><summary>{L('Mes demandes')}</summary><ul>{data.requests.map(r => <li key={r.id}>{r.appName} · {L(REQ_STATUS[r.status] ?? r.status)} · {new Date(r.createdAt).toLocaleDateString(appLocale())}{r.reviewNote && <> — {r.reviewNote}</>}</li>)}</ul></details>}
      {!pending && <form className="pv-form" onSubmit={submit}>
        <h4>{L('Demander un accès API')}</h4>
        <label>{L('Nom de l’application')}<input required minLength={2} maxLength={120} value={form.appName} onChange={e => setForm({ ...form, appName: e.target.value })} /></label>
        <label>{L('Type d’application')}<select value={form.family} onChange={e => setForm({ ...form, family: e.target.value })}>{API_FAMILIES.filter(([f]) => f !== 'MOBILE' && f !== 'ADMINISTRATION').map(([f, l]) => <option key={f} value={f}>{L(l)}</option>)}</select></label>
        <fieldset><legend>{L('Autorisations demandées')}</legend>{API_SCOPES.map(s => <label key={s.id} style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.scopes.includes(s.id)} onChange={e => setForm({ ...form, scopes: e.target.checked ? [...form.scopes, s.id] : form.scopes.filter(x => x !== s.id) })} />{L(s.label)}</label>)}</fieldset>
        <label>{L('Pays concernés')}<CountrySearchSelect multiple kind="filter" label={L('Pays concernés')} value={form.countries} onChange={countries => setForm({ ...form, countries })} /></label>
        <label>{L('Usage prévu')}<textarea required minLength={10} maxLength={2000} rows={3} value={form.useCase} onChange={e => setForm({ ...form, useCase: e.target.value })} placeholder={L('Ex. suivre l’avancement des dossiers des clients de mon cabinet')} /></label>
        <Button type="submit" disabled={busy || !form.scopes.length}>{L('Envoyer la demande')}</Button>
      </form>}
    </>}
    {error && <p role="alert" className="pv-error">{error}</p>}
  </section>;
}
