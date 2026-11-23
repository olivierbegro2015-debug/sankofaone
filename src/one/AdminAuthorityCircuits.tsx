// Lot 4 : back-office › Pilotage › Lieux de dépôt. L'équipe enregistre pour chaque ville la source, le tribunal et la date de revue ;
// seule l'administration globale donne le visa (règles dans authorityRegistry.ts, appliquées par le moteur).
import { useEffect, useState } from 'react';
import { History, LoaderCircle, MapPinned } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import { userErrorText } from './userError';
import type { Procedure, RouteKind, RouteStatus } from './authorityRouting';
import { KIND_LABEL, PROCEDURES, PROCEDURE_LABEL, STATUS_LABEL, visaError, type Circuit, type CircuitInput } from './authorityRegistry';

type List = { country: string; countries: string[]; global: boolean; today: string; items: Circuit[] };
type Event = { action: string; mine: boolean; at: string; status: string };
const ACTION_LABEL: Record<string, string> = { PROPOSED: 'Proposée', EDITED: 'Modifiée', EDITED_VISA_REMOVED: 'Modifiée, visa retiré', VISA_REMOVED: 'Visa retiré', VISA_AVAILABLE_VALIDATED: 'Visa : validée', VISA_UNAVAILABLE: 'Visa : indisponible', VISA_LEGALLY_INAPPLICABLE: 'Visa : non applicable' };
const blank = (country: string): CircuitInput => ({ country, cityLabel: '', kind: 'REGISTRY_COURT', authority: '', office: '', court: '', procedures: ['CREATION'], sourceUrl: '', legalBasis: '', checkedOn: '', reviewBefore: '', note: '' });

export function AdminAuthorityCircuits() {
  const [data, setData] = useState<List | null>(null);
  const [country, setCountry] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState<CircuitInput>(blank('CI'));
  const [editing, setEditing] = useState<Circuit | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [history, setHistory] = useState<{ id: string; items: Event[] } | null>(null);

  const load = (c = country) => request<List>(`/v2/admin/authority-circuits${c ? `/${c}` : ''}`, { fresh: true })
    .then(d => { setData(d); setCountry(d.country); setErr(''); setForm(f => f.country === d.country ? f : blank(d.country)); })
    .catch(e => setErr(userErrorText(e, L('Les lieux de dépôt n’ont pas pu être chargés.'))));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof CircuitInput>(k: K, v: CircuitInput[K]) => setForm(f => ({ ...f, [k]: v }));
  const toggleProc = (p: Procedure) => set('procedures', form.procedures.includes(p) ? form.procedures.filter(x => x !== p) : [...form.procedures, p]);

  async function save() {
    setBusy('form'); setMsg('');
    try {
      if (editing) await request(`/v2/admin/authority-circuits/${editing.id}/update`, { method: 'POST', body: JSON.stringify({ ...form, revision: editing.revision }) });
      else await request('/v2/admin/authority-circuits', { method: 'POST', body: JSON.stringify(form) });
      setMsg(editing ? L('Voie modifiée.') : L('Voie enregistrée « à vérifier ».')); setEditing(null); setForm(blank(country)); await load();
    } catch (e) { setMsg(userErrorText(e, L('La voie n’a pas pu être enregistrée. Réessaie.'))); }
    finally { setBusy(''); }
  }
  async function visa(c: Circuit, status: RouteStatus) {
    if (status !== 'NEEDS_CONFIRMATION' && !window.confirm(`${L('Donner le visa')} « ${L(STATUS_LABEL[status])} » ${L('pour')} ${c.cityLabel} · ${c.authority} ?`)) return;
    setBusy(c.id); setMsg('');
    try { await request(`/v2/admin/authority-circuits/${c.id}/visa`, { method: 'POST', body: JSON.stringify({ status, revision: c.revision }) }); setMsg(L('Visa enregistré.')); await load(); }
    catch (e) { setMsg(userErrorText(e, L('Le visa n’a pas pu être enregistré.'))); }
    finally { setBusy(''); }
  }
  async function showHistory(c: Circuit) {
    if (history?.id === c.id) { setHistory(null); return; }
    try { setHistory({ id: c.id, items: await request<Event[]>(`/v2/admin/authority-circuits/${c.id}/history`, { fresh: true }) }); }
    catch (e) { setMsg(userErrorText(e, L('L’historique n’a pas pu être chargé.'))); }
  }
  const edit = (c: Circuit) => { setEditing(c); setForm({ country: c.country, cityLabel: c.cityLabel, kind: c.kind, authority: c.authority, office: c.office, court: c.court, procedures: c.procedures, sourceUrl: c.sourceUrl, legalBasis: c.legalBasis, checkedOn: c.checkedOn, reviewBefore: c.reviewBefore, note: c.note }); setMsg(''); };

  const title = <h2 className="c5-panel-title" id="circ-title"><MapPinned size={18} /> {L('Lieux de dépôt par ville')}</h2>;
  if (err) return <section className="c5-panel">{title}<p className="one-r-error" role="alert">{err}</p></section>;
  if (!data) return <section className="c5-panel">{title}<p>{L('Chargement…')}</p></section>;
  return <section className="c5-panel" aria-labelledby="circ-title">
    {title}
    <div className="c5-form">
      <label className="c5-field">{L('Pays')}<select value={country} onChange={e => { setEditing(null); void load(e.target.value); }}>{data.countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>
    </div>

    {!data.items.length ? <p style={{ margin: '12px 0' }}>{L('Aucune voie enregistrée pour ce pays. Les règles de départ s’appliquent.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
      <thead><tr><th>{L('Ville')}</th><th>{L('Autorité')}</th><th>{L('Tribunal compétent')}</th><th>{L('Démarches')}</th><th>{L('Source')}</th><th>{L('Revue')}</th><th>{L('État')}</th><th>{L('Actions')}</th></tr></thead>
      <tbody>{data.items.map(c => {
        const expired = Boolean(c.reviewBefore) && c.reviewBefore < data.today;
        const canValidate = !visaError(c, 'AVAILABLE_VALIDATED', { global: data.global, today: data.today });
        return <tr key={c.id}>
          <td><strong>{c.cityLabel}</strong></td>
          <td>{L(KIND_LABEL[c.kind])}<br /><small>{c.authority}{c.office ? ` · ${c.office}` : ''}</small></td>
          <td>{c.court || '—'}</td>
          <td>{c.procedures.map(p => L(PROCEDURE_LABEL[p])).join(', ')}</td>
          <td>{c.sourceUrl ? <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{L('Ouvrir')}</a> : '—'}<br /><small>{c.checkedOn ? `${L('vérifiée le')} ${c.checkedOn}` : L('non vérifiée')}</small>{c.legalBasis ? <><br /><small>{c.legalBasis}</small></> : null}</td>
          <td>{c.reviewBefore || '—'}{expired && <><br /><b>{L('Revue dépassée')}</b></>}</td>
          <td>{L(STATUS_LABEL[c.status])}{c.validatedAt ? <><br /><small>{L('visa le')} {c.validatedAt.slice(0, 10)}</small></> : null}</td>
          <td><div className="c5-actions" style={{ marginTop: 0 }}>
            <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => edit(c)}>{L('Modifier')}</button>
            {data.global && c.status !== 'AVAILABLE_VALIDATED' && <button type="button" className="c5-btn small" disabled={Boolean(busy) || !canValidate} title={canValidate ? '' : visaError(c, 'AVAILABLE_VALIDATED', { global: data.global, today: data.today }) ?? ''} onClick={() => void visa(c, 'AVAILABLE_VALIDATED')}>{L('Valider')}</button>}
            {data.global && c.status !== 'UNAVAILABLE' && <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void visa(c, 'UNAVAILABLE')}>{L('Indisponible')}</button>}
            {data.global && c.status !== 'LEGALLY_INAPPLICABLE' && <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void visa(c, 'LEGALLY_INAPPLICABLE')}>{L('Non applicable')}</button>}
            {data.global && c.status !== 'NEEDS_CONFIRMATION' && <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void visa(c, 'NEEDS_CONFIRMATION')}>{L('Retirer le visa')}</button>}
            <button type="button" className="c5-btn secondary small" onClick={() => void showHistory(c)} aria-label={`${L('Historique')} ${c.cityLabel}`}><History size={14} /></button>
          </div>
          {history?.id === c.id && <ul>{history.items.map((e, i) => <li key={i}><small>{e.at.slice(0, 16).replace('T', ' ')} · {L(ACTION_LABEL[e.action] ?? e.action)}{e.mine ? ` · ${L('toi')}` : ''}</small></li>)}</ul>}
          </td>
        </tr>;
      })}</tbody>
    </table></div>}

    <h3 className="c5-panel-title" style={{ marginTop: 18 }}>{editing ? `${L('Modifier')} · ${editing.cityLabel}` : L('Ajouter une voie')}</h3>
    <div className="c5-form">
      <label className="c5-field">{L('Ville du siège')}<input value={form.cityLabel} maxLength={80} placeholder="Daloa" onChange={e => set('cityLabel', e.target.value)} /></label>
      <label className="c5-field">{L('Type')}<select value={form.kind} onChange={e => set('kind', e.target.value as RouteKind)}><option value="REGISTRY_COURT">{L(KIND_LABEL.REGISTRY_COURT)}</option><option value="ONE_STOP">{L(KIND_LABEL.ONE_STOP)}</option></select></label>
      <label className="c5-field">{L('Autorité')}<input value={form.authority} maxLength={160} placeholder={form.kind === 'ONE_STOP' ? 'CEPICI · bureau régional' : 'Greffe du tribunal de première instance'} onChange={e => set('authority', e.target.value)} /></label>
      <label className="c5-field">{L('Bureau (facultatif)')}<input value={form.office} maxLength={120} onChange={e => set('office', e.target.value)} /></label>
      <label className="c5-field">{L('Tribunal compétent (ressort)')}<input value={form.court} maxLength={160} placeholder="Tribunal de première instance de Daloa" onChange={e => set('court', e.target.value)} /></label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="c5-field">{L('Démarches reçues')}</legend><div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8 }}>{PROCEDURES.map(p => <label key={p} className="c5-check"><input type="checkbox" checked={form.procedures.includes(p)} onChange={() => toggleProc(p)} />{L(PROCEDURE_LABEL[p])}</label>)}</div></fieldset>
      <label className="c5-field c5-span">{L('Source officielle (https)')}<input value={form.sourceUrl} maxLength={500} inputMode="url" placeholder="https://" onChange={e => set('sourceUrl', e.target.value)} /></label>
      <label className="c5-field c5-span">{L('Texte ou instruction qui fonde la décision')}<input value={form.legalBasis} maxLength={300} placeholder="AUDCG art. 35 ; arrêté…" onChange={e => set('legalBasis', e.target.value)} /></label>
      <label className="c5-field">{L('Vérifiée le')}<input type="date" value={form.checkedOn} max={data.today} onChange={e => set('checkedOn', e.target.value)} /></label>
      <label className="c5-field">{L('À revoir avant le')}<input type="date" value={form.reviewBefore} min={data.today} onChange={e => set('reviewBefore', e.target.value)} /></label>
      <label className="c5-field c5-span">{L('Note pour le client (facultatif)')}<input value={form.note} maxLength={500} onChange={e => set('note', e.target.value)} /></label>
    </div>
    <div className="c5-actions">
      <button type="button" className="c5-btn" disabled={busy === 'form' || !form.cityLabel.trim() || !form.authority.trim()} onClick={() => void save()}>{busy === 'form' ? <LoaderCircle size={16} className="animate-spin" /> : null}{editing ? L('Enregistrer les changements') : L('Enregistrer « à vérifier »')}</button>
      {editing && <button type="button" className="c5-btn secondary" onClick={() => { setEditing(null); setForm(blank(country)); }}>{L('Annuler')}</button>}
    </div>
    {msg && <p role="status">{msg}</p>}
  </section>;
}
