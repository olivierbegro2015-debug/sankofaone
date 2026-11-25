// Lot B : désignation du second relecteur (administrateur global seulement) et accès défini par droits et pays.
import { useCallback, useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { REVIEWER_NEVER, REVIEWER_RIGHTS, REVIEWER_RIGHT_LABEL, type ReviewerRight } from './regulatoryRules';
import { RulesPanel } from './RulesPanel';
import './rules.css';

type Reviewer = { id: string; name: string; email: string; countries: string[]; rights: ReviewerRight[]; note: string; createdAt: string; revokedAt: string | null };

export function AdminReviewers() {
  const [items, setItems] = useState<Reviewer[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [countries, setCountries] = useState('CI');
  const [rights, setRights] = useState<ReviewerRight[]>([...REVIEWER_RIGHTS]);
  const load = useCallback(() => request<{ reviewers: Reviewer[] }>('/v2/admin/reviewers', { fresh: true }).then(r => { setItems(r.reviewers); setError(''); }).catch(e => setError((e as Error).message)), []);
  useEffect(() => { void load(); }, [load]);
  const designate = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await request<{ name: string }>('/v2/admin/reviewers', { method: 'POST', body: JSON.stringify({ email, countries: countries.split(/[\s,;]+/).filter(Boolean), rights }) });
      setNotice(`${r.name || email} ${L('est maintenant second relecteur.')}`); setEmail(''); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const revoke = async (r: Reviewer) => {
    if (!confirm(`${L('Retirer la désignation de')} ${r.name || r.email} ?`)) return;
    setBusy(true); setError('');
    try { await request(`/v2/admin/reviewers/${r.id}/revoke`, { method: 'POST', body: '{}' }); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const active = (items ?? []).filter(r => !r.revokedAt);
  return <>
    <section className="c5-panel rl-reviewers" aria-labelledby="rv-title">
      <h2 className="c5-panel-title" id="rv-title"><UserCheck size={18} /> {L('Second relecteur')}</h2>
      {error && <p className="one-r-error" role="alert">{error}</p>}
      {notice && <p className="c5-review-ok" role="status">{notice}</p>}
      {active.map(r => <div key={r.id} className="c5-row"><span><b>{r.name || r.email}</b><small>{r.email} · {r.countries.join(', ')} · {r.rights.map(x => L(REVIEWER_RIGHT_LABEL[x] ?? x)).join(' · ')} · {L('depuis le')} {new Date(r.createdAt).toLocaleDateString(appLocale())}</small></span><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void revoke(r)}>{L('Retirer')}</button></div>)}
      {items && !active.length && <form className="rl-form" onSubmit={e => { e.preventDefault(); void designate(); }}>
        <div className="rl-grid">
          <label className="c5-field">{L('Adresse e-mail de son compte')}<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label className="c5-field">{L('Pays (codes, ex. CI)')}<input value={countries} onChange={e => setCountries(e.target.value.toUpperCase())} required /></label>
        </div>
        <div className="rl-rights">{REVIEWER_RIGHTS.map(x => <label key={x} className="rl-check"><input type="checkbox" checked={rights.includes(x)} onChange={e => setRights(v => e.target.checked ? [...v, x] : v.filter(y => y !== x))} /><span>{L(REVIEWER_RIGHT_LABEL[x])}</span></label>)}</div>
        <small className="c5-td-sub">{L('Pour valider les modèles d’actes, désigne un juriste de Legalis Africa du pays concerné.')}</small>
        <small className="c5-td-sub">{L('Jamais accessible au second relecteur')} : {REVIEWER_NEVER.map(x => L(x)).join(' · ')}.</small>
        <div className="c5-actions"><button className="c5-btn small" disabled={busy || !rights.length}>{L('Désigner')}</button></div>
      </form>}
      {(items ?? []).filter(r => r.revokedAt).slice(0, 5).map(r => <small key={r.id} className="c5-td-sub">{r.name || r.email} · {L('retiré le')} {new Date(r.revokedAt ?? '').toLocaleDateString(appLocale())}</small>)}
    </section>
    <RulesPanel base="/v2/admin/rules" countries={['CI', 'OHADA', ...active.flatMap(r => r.countries).filter(c => c !== 'CI')]} />
  </>;
}
