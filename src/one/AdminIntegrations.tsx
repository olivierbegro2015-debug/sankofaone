// Back-office: state of every external service (outbound) and API keys of partner applications (inbound).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { reportLoadError } from './loadError';
import { Copy, KeyRound } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import { INTEGRATIONS, INTEGRATION_STATE_LABEL, type IntegrationState } from './integrations';
import { API_BASE_PATH, API_FAMILIES, API_SCOPES, scopeLabel } from './apiAccess';
import { Button } from '@/components/ui/button';
import { AdminApiRequests, AdminETribCom } from './AdminETribCom';
import { AdminTaxProfiles } from './v52/TaxProfileCard';
import { AdminSwitches } from './AdminSwitches';
import { AdminVatRates } from './AdminVatRates';
import { AdminPriceHistory } from './AdminPriceHistory';
import './aiCosts.css';
import { AdminSubscriptions } from './AdminSubscriptions';
import { OUTBOUND } from './outbound';
import { CountrySearchSelect } from './CountrySearchSelect';
import { AdminLegalisLink } from './AdminLegalisLink';
import { AdminWaveGuide } from './AdminWaveGuide';

type Client = { id: string; publicId: string; name: string; family: string; contactEmail: string; countries: string[]; scopes: string[]; keyPrefix: string; agreementReference: string; status: string; createdAt: string; lastUsedAt: string | null; grants: number; webhooks: number; submissions?: Record<string, number> };
const FAMILY = Object.fromEntries(API_FAMILIES) as Record<string, string>;
const TONE: Record<IntegrationState, string> = { ACTIVE: '', TEST: 'warm', READY: 'warm', LINK_ONLY: 'warm', PLANNED: 'warm' };

export function AdminIntegrations() {
  const [states, setStates] = useState<Record<string, IntegrationState>>({});
  const [clients, setClients] = useState<Client[] | null>(null);
  const [family, setFamily] = useState('ALL');
  const [country, setCountry] = useState('');
  const [error, setError] = useState('');
  const [key, setKey] = useState<{ name: string; publicId: string; apiKey: string } | null>(null);
  const [form, setForm] = useState({ name: '', family: 'PARTNER', contactEmail: '', agreementReference: '', countries: [] as string[], scopes: ['catalog:read'] as string[] });
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState('');
  const [call, setCall] = useState({ service: '', op: '', businessId: '', reference: '', consent: false });
  const ready = useMemo(() => INTEGRATIONS.filter(i => OUTBOUND[i.id] && states[i.id] === 'ACTIVE'), [states]);
  const ops = call.service ? OUTBOUND[call.service]?.ops ?? [] : [];
  const chosen = ops.find(o => o.id === call.op);
  const load = useCallback(() => {
    request<{ id: string; state: IntegrationState }[]>('/v2/admin/integrations').then(r => setStates(Object.fromEntries(r.map(x => [x.id, x.state])))).catch(e => setError(e instanceof Error ? e.message : 'Chargement impossible.'));
    request<Client[]>('/v2/admin/api-clients').then(setClients).catch(e => { reportLoadError(e); setClients([]); });
  }, []);
  useEffect(load, [load]);
  const shown = useMemo(() => INTEGRATIONS.filter(i => (family === 'ALL' || i.family === family) && (!country || i.countries === 'ALL' || i.countries.includes(country))), [family, country]);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await request<{ client: Client; apiKey: string }>('/v2/admin/api-clients', { method: 'POST', body: JSON.stringify(form) }); setKey({ name: r.client.name, publicId: r.client.publicId, apiKey: r.apiKey }); setForm(f => ({ ...f, name: '', contactEmail: '', agreementReference: '' })); load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Création impossible.'); } finally { setBusy(false); }
  }
  async function revoke(c: Client) {
    if (!confirm(`Révoquer la clé de ${c.name} ? L’application ne pourra plus appeler l’API.`)) return;
    try { await request(`/v2/admin/api-clients/${c.id}`, { method: 'POST', body: JSON.stringify({ action: 'revoke' }) }); load(); } catch (err) { setError(err instanceof Error ? err.message : 'Révocation impossible.'); }
  }
  async function test(id: string) {
    setError(''); setOutcome('');
    try { const r = await request<{ httpStatus: number }>(`/v2/admin/integrations/${id}/test`, { method: 'POST', body: '{}' }); setOutcome(`${id} : ${L('réponse')} HTTP ${r.httpStatus}.`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Test impossible.'); }
  }
  async function use(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setOutcome('');
    try { const r = await request<{ httpStatus: number; reference: string | null; status: string | null; message: string | null }>(`/v2/admin/integrations/${call.service}/call`, { method: 'POST', body: JSON.stringify({ op: call.op, businessId: call.businessId.trim(), reference: call.reference.trim() || undefined, consentConfirmed: call.consent }) });
      setOutcome(`${L('Réponse reçue')} (HTTP ${r.httpStatus})${r.reference ? ` · ${L('référence')} ${r.reference}` : ''}${r.status ? ` · ${r.status}` : ''}${r.message ? ` — ${r.message}` : ''}. ${L('Information seulement : aucune preuve officielle n’est enregistrée.')}`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Appel impossible.'); } finally { setBusy(false); }
  }
  const toggle = (list: string[], v: string) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  return <>
    {error && <p role="alert" className="c5-error">{error}</p>}
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Services extérieurs')}</h2>
      <p className="c5-note">{L('Chaque administration et partenaire financier a sa connexion prête. Un service passe « Branché » dès que son adresse et sa clé d’accès sont enregistrées côté serveur ; une réponse reçue n’est jamais une preuve officielle. Mobile Money : encaissé par JoonaPay ou CinetPay (dès son activation) ; pays des opérateurs indicatifs.')}</p>
      <div className="c5-actions">
        <select value={family} onChange={e => setFamily(e.target.value)} aria-label={L('Famille')}><option value="ALL">{L('Toutes les familles')}</option>{API_FAMILIES.filter(([f]) => f !== 'MOBILE').map(([f, l]) => <option key={f} value={f}>{L(l)}</option>)}</select>
        <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={country} onChange={setCountry} />
      </div>
      <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Service')}</th><th>{L('Famille')}</th><th>{L('Pays')}</th><th>{L('Usage')}</th><th>{L('Préalable')}</th><th>{L('État')}</th></tr></thead>
        <tbody>{shown.map(i => <tr key={i.id}>
          <td>{i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer">{i.name}</a> : i.name}{i.url && !i.urlConfirmed && <small> · {L('lien à confirmer')}</small>}</td>
          <td>{L(FAMILY[i.family] ?? i.family)}</td>
          <td>{i.countries === 'ALL' ? L('Tous') : i.countries.length > 3 ? `${i.countries.length} ${L('pays')}` : i.countries.map(countryName).join(', ')}</td>
          <td>{L(i.purpose)}<br /><small>{L(i.data)}</small></td>
          <td><small>{L(i.prerequisite)}</small></td>
          <td><span className={`c5-badge ${TONE[states[i.id] ?? 'PLANNED']}`}>{L(INTEGRATION_STATE_LABEL[states[i.id] ?? 'PLANNED'])}</span>{OUTBOUND[i.id] && <><br /><small>{(OUTBOUND[i.id]?.ops ?? []).map(o => L(o.label)).join(' · ')}</small></>}{OUTBOUND[i.id] && states[i.id] === 'ACTIVE' && <><br /><Button size="sm" variant="outline" type="button" onClick={() => void test(i.id)}>{L('Tester la connexion')}</Button></>}</td>
        </tr>)}</tbody>
      </table></div>
    </section>

    {outcome && <p role="status" className="c5-note ok">{outcome}</p>}
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Utiliser un service branché')}</h2>
      {ready.length === 0 ? <p className="c5-note">{L('Aucun service branché pour le moment : chaque service s’active dès que son adresse et sa clé d’accès sont enregistrées.')}</p> : <form className="c5-form" onSubmit={use}>
        <label className="c5-field">{L('Service')}<select required value={call.service} onChange={e => setCall({ ...call, service: e.target.value, op: '' })}><option value="">—</option>{ready.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
        <label className="c5-field">{L('Opération')}<select required value={call.op} onChange={e => setCall({ ...call, op: e.target.value })}><option value="">—</option>{ops.map(o => <option key={o.id} value={o.id}>{L(o.label)}</option>)}</select></label>
        <label className="c5-field">{L('Identifiant de l’entreprise')}<input required maxLength={40} value={call.businessId} onChange={e => setCall({ ...call, businessId: e.target.value })} /></label>
        {chosen?.path.includes('{ref}') && <label className="c5-field">{L('Référence')}<input required maxLength={160} value={call.reference} onChange={e => setCall({ ...call, reference: e.target.value })} /></label>}
        {chosen?.consent && <label className="c5-check"><input type="checkbox" checked={call.consent} onChange={e => setCall({ ...call, consent: e.target.checked })} required /><span>{L('Le client a donné son accord écrit pour cette transmission.')}</span></label>}
        <div className="c5-actions"><Button type="submit" disabled={busy}>{L('Envoyer')}</Button></div>
      </form>}
    </section>

    <AdminWaveGuide />
    <AdminLegalisLink onCreated={load} />
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Applications partenaires (API SANKOFA ONE)')}</h2>
      <p className="c5-note">{L('Adresse de l’API')} : <code>{API_BASE_PATH}</code> · <a href="/developpeurs" target="_blank" rel="noreferrer">{L('documentation')}</a>. {L('Une application ne lit les données d’une entreprise qu’après l’accord de son dirigeant dans « Mon compte › Entreprises ».')}</p>
      {key && <div className="c5-note ok" role="status"><KeyRound size={15} /> <b>{key.name}</b> · {L('identifiant à donner aux clients')} : <code>{key.publicId}</code><br />{L('Clé secrète, affichée une seule fois : transmets-la par un canal sûr.')} <code style={{ wordBreak: 'break-all' }}>{key.apiKey}</code> <Button size="sm" variant="outline" type="button" onClick={() => void navigator.clipboard?.writeText(key.apiKey)}><Copy size={14} />{L('Copier')}</Button> <Button size="sm" variant="outline" type="button" onClick={() => setKey(null)}>{L('Fermer')}</Button></div>}
      {clients === null ? <p>{L('Chargement…')}</p> : clients.length === 0 ? <p className="c5-note">{L('Aucune application pour le moment.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Application')}</th><th>{L('Autorisations')}</th><th>{L('Clients')}</th><th>{L('Dernier appel')}</th><th /></tr></thead>
        <tbody>{clients.map(c => <tr key={c.id}>
          <td><b>{c.name}</b> · {L(FAMILY[c.family] ?? c.family)}<br /><small><code>{c.publicId}</code> · sk1_{c.keyPrefix}… · {c.countries.length ? c.countries.join(', ') : L('tous pays')}{c.agreementReference ? ` · ${L('convention')} ${c.agreementReference}` : ''}</small></td>
          <td><small>{c.scopes.join(', ')}</small></td>
          <td>{c.grants} · {c.webhooks} {L('alerte(s)')}{c.submissions && Object.keys(c.submissions).length ? <><br /><small>{L('Envois (30 j)')} : {Object.values(c.submissions).reduce((x, y) => x + y, 0)} · {L('acceptés')} {c.submissions['ACCEPTED'] ?? 0} · {L('en attente')} {c.submissions['RECEIVED'] ?? 0}</small></> : null}</td>
          <td>{c.lastUsedAt ? new Date(c.lastUsedAt).toLocaleString('fr-FR') : '—'}</td>
          <td>{c.status === 'ACTIVE' ? <Button size="sm" variant="outline" onClick={() => void revoke(c)}>{L('Révoquer')}</Button> : <span className="c5-badge warm">{L('Révoquée')}</span>}</td>
        </tr>)}</tbody>
      </table></div>}
      <form className="c5-form" onSubmit={create}>
        <label className="c5-field">{L('Nom de l’application')}<input required minLength={2} maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label className="c5-field">{L('Famille')}<select value={form.family} onChange={e => setForm({ ...form, family: e.target.value })}>{API_FAMILIES.map(([f, l]) => <option key={f} value={f}>{L(l)}</option>)}</select></label>
        <label className="c5-field">{L('E-mail technique')}<input type="email" maxLength={160} value={form.contactEmail} onChange={e => setForm({ ...form, contactEmail: e.target.value })} /></label>
        <label className="c5-field">{L('Référence de la convention signée')}<input maxLength={160} value={form.agreementReference} onChange={e => setForm({ ...form, agreementReference: e.target.value })} placeholder={L('Obligatoire pour lire ou envoyer des données de personnes')} /></label>
        <fieldset className="c5-field c5-span"><legend>{L('Autorisations')}</legend>{API_SCOPES.map(s => <label key={s.id} style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.scopes.includes(s.id)} onChange={() => setForm({ ...form, scopes: toggle(form.scopes, s.id) })} />{s.id} — {L(scopeLabel(s.id))}{s.needsGrant ? ` (${L('avec accord du client')})` : ''}</label>)}</fieldset>
        <label className="c5-field c5-span">{L('Pays ouverts (aucun = tous)')}<CountrySearchSelect multiple kind="filter" label={L('Pays ouverts (aucun = tous)')} allLabel={L('Tous les pays')} value={form.countries} onChange={countries => setForm({ ...form, countries })} /></label>
        <div className="c5-actions c5-span"><Button type="submit" disabled={busy || !form.scopes.length}><KeyRound size={16} />{L('Créer la clé d’accès')}</Button></div>
      </form>
    </section>
    <AdminApiRequests />
    <AdminETribCom />
    <AdminSubscriptions />
    <AdminVatRates />
    <AdminPriceHistory />
    <AdminSwitches />
    <AdminTaxProfiles />
  </>;
}
