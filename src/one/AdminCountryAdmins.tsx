// Back-office › Réglages › Admins pays: super admins name a country admin by e-mail; each admin sees only its country.
import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, X } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { countryName } from './countries';
import { CountrySearchSelect } from './CountrySearchSelect';
import { CountryFlag } from './v5/Shell';

type Admin = { userId: string; name: string; email: string; superAdmin: boolean; countries: string[] };
type Pending = { email: string; country: string; createdAt: string };

export function AdminCountryAdmins() {
  const [data, setData] = useState<{ admins: Admin[]; pending: Pending[] } | null>(null);
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('CI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(() => request<{ admins: Admin[]; pending: Pending[] }>('/v2/admin/admins', { fresh: true }).then(r => { setData(r); setError(''); }).catch(e => setError((e as Error).message)), []);
  useEffect(() => { void load(); }, [load]);
  const grant = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await request<{ email: string; country: string; active: boolean }>('/v2/admin/admins', { method: 'POST', body: JSON.stringify({ email, country }) });
      setNotice(r.active ? `${r.email} ${L('est maintenant admin pour')} ${countryName(r.country)}.` : `${r.email} ${L('n’a pas encore de compte : son accès s’ouvrira dès qu’il aura confirmé son inscription avec cette adresse.')}`);
      setEmail(''); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const revoke = async (mail: string, c: string) => {
    if (!confirm(`${L('Retirer l’accès admin')} ${countryName(c)} ${L('de')} ${mail} ?`)) return;
    setBusy(true); setError(''); setNotice('');
    try { await request('/v2/admin/admins/revoke', { method: 'POST', body: JSON.stringify({ email: mail, country: c }) }); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const supers = (data?.admins ?? []).filter(a => a.superAdmin);
  const countryAdmins = (data?.admins ?? []).filter(a => a.countries.length && !a.superAdmin);
  return <section className="c5-panel" aria-labelledby="ca-title">
    <h2 className="c5-panel-title" id="ca-title"><ShieldCheck size={18} /> {L('Accès au back-office')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {notice && <p className="c5-review-ok" role="status">{notice}</p>}
    <h3>{L('Super admins (tous les pays)')}</h3>
    {supers.map(a => <div key={a.userId} className="c5-row"><span><b>{a.name || a.email}</b><small>{a.email}</small></span><span className="c5-badge">{L('Tous les pays')}</span></div>)}
    <h3>{L('Admins pays')}</h3>
    {data && !countryAdmins.length && !data.pending.length && <p className="c5-td-sub">{L('Aucun admin pays pour l’instant.')}</p>}
    {countryAdmins.flatMap(a => a.countries.map(c => <div key={`${a.userId}-${c}`} className="c5-row"><span><b>{a.name || a.email}</b><small>{a.email}</small></span><span className="c5-actions"><span className="c5-badge"><CountryFlag code={c} className="c5-flag-sm" />{countryName(c)}</span><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void revoke(a.email, c)}><X size={14} />{L('Retirer')}</button></span></div>))}
    {(data?.pending ?? []).map(p => <div key={`${p.email}-${p.country}`} className="c5-row"><span><b>{p.email}</b><small>{L('En attente de son inscription')} · {L('depuis le')} {new Date(p.createdAt).toLocaleDateString(appLocale())}</small></span><span className="c5-actions"><span className="c5-badge warm"><CountryFlag code={p.country} className="c5-flag-sm" />{countryName(p.country)}</span><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void revoke(p.email, p.country)}><X size={14} />{L('Annuler')}</button></span></div>)}
    <form className="rl-form" onSubmit={e => { e.preventDefault(); void grant(); }}>
      <h3><UserPlus size={16} /> {L('Nommer un admin pays')}</h3>
      <div className="rl-grid">
        <label className="c5-field">{L('Adresse e-mail de la personne')}<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <CountrySearchSelect kind="operating" label={L('Pays')} value={country} onChange={setCountry} />
      </div>
      <small className="c5-td-sub">{L('Un admin pays voit et traite seulement les dossiers de son pays. Il ne peut ni nommer d’autres admins ni changer les réglages de la plateforme.')}</small>
      <div className="c5-actions"><button className="c5-btn small" disabled={busy || !country}>{L('Nommer')}</button></div>
    </form>
  </section>;
}
