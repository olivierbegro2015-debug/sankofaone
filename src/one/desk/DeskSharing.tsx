// Accords de partage de données des campagnes : la direction propose, Legalis Africa valide ; sur chaque fiche,
// l'agent lit la phrase et note le « oui » de la personne (ou son retrait). Rules: sharing.ts.
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, Share2, ShieldCheck } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { LEVELS, LEVEL_LABEL, PURPOSES, PURPOSE_LABEL, RECIPIENT_KINDS, RECIPIENT_KIND_LABEL, SHARE_FIELDS, SHARE_FIELD_LABEL, agreementError, today, type Level, type ShareField } from './sharing';
import { day, errorText, saveCsv, type SharingAgreement, type SharingList, type SharingView, type UnitRow } from './types';
import './sharingTerms';

const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const empty = () => ({ campaignId: '', recipientName: '', recipientKind: 'FUNDER', purpose: 'FOLLOWUP', level: 'AGGREGATE' as Level, fields: [] as ShareField[], startsOn: today(), endsOn: plusDays(365), reference: '', note: '' });

/** Agreements of every campaign, with the files for the recipients and, for the direction, a proposal form. */
export function CampaignSharingPanel({ campaigns }: { campaigns: UnitRow[] }) {
  const [data, setData] = useState<SharingList | null>(null);
  const [form, setForm] = useState(empty());
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => { setError(''); return request<SharingList>('/v2/desk/sharing', { fresh: true }).then(d => { setData(d); setError(''); }).catch(() => { setData(null); setError(L('Lecture impossible.')); }); };
  useEffect(() => { void load(); }, [campaigns.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = campaigns.filter(c => c.active);
  if (!data) return error ? <><p role="alert" className="gd-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></> : <p role="status">{L('Chargement…')}</p>;
  if (!active.length && !data.items.length) return null;
  const set = (patch: Partial<ReturnType<typeof empty>>) => setForm(f => ({ ...f, ...patch }));
  const toggle = (f: ShareField) => set({ fields: form.fields.includes(f) ? form.fields.filter(x => x !== f) : [...form.fields, f] });
  async function propose(e: FormEvent) {
    e.preventDefault(); setError(''); setDone('');
    const input = { ...form, fields: form.level === 'INDIVIDUAL' ? form.fields : [] };
    if (!input.campaignId) { setError(L('Choisis la campagne.')); return; }
    const err = agreementError(input); if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request('/v2/desk/sharing', { method: 'POST', body: JSON.stringify(input) }); setForm(empty()); setOpen(false); setDone(L('Accord envoyé à Legalis Africa pour validation.')); await load(); }
    catch (x) { setError(errorText(x, L('Enregistrement impossible.'))); } finally { setBusy(false); }
  }
  async function act(a: SharingAgreement, kind: 'export' | 'withdraw' | 'revoke') {
    setError(''); setDone('');
    let reason = '';
    if (kind === 'revoke') { reason = window.prompt(L('Pourquoi arrêter cet accord ? Plus rien ne sera partagé.')) ?? ''; if (reason.trim().length < 3) return; }
    setBusy(true);
    try {
      if (kind === 'export') { const r = await request<{ name: string; csv: string; rows: number }>(`/v2/desk/sharing/${a.id}/export`, { fresh: true }); saveCsv(r.name, r.csv); setDone(L('Fichier prêt. Envoie-le seulement à l’organisme de l’accord.')); }
      else { await request(`/v2/desk/sharing/${a.id}/${kind}`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) }); setDone(L(kind === 'revoke' ? 'Accord arrêté : plus rien n’est partagé.' : 'Proposition retirée.')); }
      await load();
    } catch (x) { setError(errorText(x, L('Action impossible.'))); } finally { setBusy(false); }
  }
  const nameOf = (id: string) => campaigns.find(c => c.id === id)?.name ?? '';
  return <section className="c5-panel" style={{ display: 'grid', gap: 8 }} aria-label={L('Partage des données')}>
    <h2 className="c5-panel-title"><Share2 size={17} /> {L('Partage des données')}</h2>
    <p className="gd-note">{L('Rien n’est partagé avant la validation de Legalis Africa. Par personne, seulement si elle a dit oui.')} {L(data.neverShared)}</p>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {done && <p role="status" className="gd-ok"><Check size={14} /> {done}</p>}
    {data.items.length > 0 && <ul className="gd-list">{data.items.map(a => <li key={a.id} className="gd-item gd-aid-item">
      <div><span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><strong>{a.recipientName}</strong><span className={`c5-badge ${a.state === 'ACTIVE' ? 'accent' : ''}`}>{L(a.stateLabel)}</span></span>
        <small>{nameOf(a.campaignId)} · {L(a.purposeLabel)} · {L(a.levelLabel)}{a.fieldLabels.length ? ` : ${a.fieldLabels.map(x => L(x)).join(', ')}` : ''}</small>
        <small>{L('Du')} {day(a.startsOn)} {L('au')} {day(a.endsOn)} · {L('convention')} {a.reference}{a.yes !== null ? ` · ${a.yes} ${L('personne(s) ont dit oui')}` : ''} · {a.exports} {L('fichier(s) remis')}</small>
        {a.decisionNote && <small>{L('Legalis Africa')} : {a.decisionNote}</small>}
        {a.revokeReason && <small>{L('Arrêté')} : {a.revokeReason}</small>}
      </div>
      {data.canManage && <div className="c5-actions">
        {a.state === 'ACTIVE' && <button type="button" className="c5-btn small" disabled={busy} onClick={() => void act(a, 'export')}><Download size={14} />{L('Fichier pour l’organisme')}</button>}
        {a.status === 'APPROVED' && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void act(a, 'revoke')}>{L('Arrêter l’accord')}</button>}
        {a.status === 'PROPOSED' && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void act(a, 'withdraw')}>{L('Retirer')}</button>}
      </div>}
    </li>)}</ul>}
    {data.canManage && active.length > 0 && !open && <span><button type="button" className="c5-btn secondary small" onClick={() => { setOpen(true); setError(''); }}>{L('Proposer un accord de partage')}</button></span>}
    {open && <form onSubmit={e => void propose(e)} className="gd-aid-edit" style={{ display: 'grid', gap: 8 }}>
      <label className="c5-field">{L('Campagne')}<select className="c5-input" value={form.campaignId} onChange={e => set({ campaignId: e.target.value })}><option value="">{L('Choisir')}</option>{active.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="c5-field">{L('Organisme qui reçoit les données')}<input className="c5-input" maxLength={160} value={form.recipientName} onChange={e => set({ recipientName: e.target.value })} /></label>
      <label className="c5-field">{L('Type d’organisme')}<select className="c5-input" value={form.recipientKind} onChange={e => set({ recipientKind: e.target.value })}>{RECIPIENT_KINDS.map(k => <option key={k} value={k}>{L(RECIPIENT_KIND_LABEL[k])}</option>)}</select></label>
      <label className="c5-field">{L('À quoi serviront les données')}<select className="c5-input" value={form.purpose} onChange={e => set({ purpose: e.target.value })}>{PURPOSES.map(k => <option key={k} value={k}>{L(PURPOSE_LABEL[k])}</option>)}</select></label>
      <fieldset className="gd-aid-fields"><legend>{L('Ce qui est partagé')}</legend>
        {LEVELS.map(l => <label key={l} className="c5-check"><input type="radio" name="share-level" checked={form.level === l} onChange={() => set({ level: l, fields: l === 'AGGREGATE' ? [] : form.fields })} /><span>{L(LEVEL_LABEL[l])}</span></label>)}
        {form.level === 'INDIVIDUAL' && <div role="group" aria-label={L('Informations par personne')} style={{ display: 'grid', gap: 4, paddingLeft: 12 }}>
          {SHARE_FIELDS.map(f => <label key={f} className="c5-check"><input type="checkbox" checked={form.fields.includes(f)} onChange={() => toggle(f)} /><span>{L(SHARE_FIELD_LABEL[f])}</span></label>)}
        </div>}
      </fieldset>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <label className="c5-field">{L('Début')}<input type="date" className="c5-input" value={form.startsOn} onChange={e => set({ startsOn: e.target.value })} /></label>
        <label className="c5-field">{L('Fin (2 ans au plus)')}<input type="date" className="c5-input" value={form.endsOn} onChange={e => set({ endsOn: e.target.value })} /></label>
      </div>
      <label className="c5-field">{L('Référence de la convention signée')}<input className="c5-input" maxLength={120} value={form.reference} onChange={e => set({ reference: e.target.value })} /></label>
      <label className="c5-field">{L('Note (facultatif)')}<input className="c5-input" maxLength={1000} value={form.note} onChange={e => set({ note: e.target.value })} /></label>
      <div className="c5-actions"><button type="submit" className="c5-btn" disabled={busy}>{L('Envoyer pour validation')}</button><button type="button" className="c5-btn secondary" onClick={() => setOpen(false)}>{L('Annuler')}</button></div>
    </form>}
  </section>;
}

type Act = (action: string, body?: Record<string, unknown>) => Promise<boolean>;
/** On one beneficiary's file: read the sentence, then record their own "yes" or its withdrawal. */
export function SharingConsentCard({ sharing, act, busy }: { sharing: SharingView; act: Act; busy: boolean }) {
  const [said, setSaid] = useState<Record<string, boolean>>({});
  return <section className="c5-panel" style={{ display: 'grid', gap: 10 }} aria-label={L('Partage de ses données')}>
    <h2 className="c5-panel-title"><ShieldCheck size={17} /> {L('Partage de ses données')}</h2>
    <p className="gd-note">{L('Sans son oui, rien n’est partagé.')} {L(sharing.neverShared)}</p>
    <ul className="gd-list">{sharing.items.map(i => <li key={i.id} className="gd-item" style={{ display: 'grid', gap: 8 }}>
      <div><strong>{i.recipientName}</strong> <span className={`c5-badge ${i.granted ? 'accent' : ''}`}>{i.granted ? `${L('A dit oui le')} ${day(i.at)}` : L('Pas d’accord : rien n’est partagé')}</span>
        {i.state !== 'ACTIVE' && <small>{L(i.stateLabel)}</small>}</div>
      {i.can.grant && <>
        <blockquote style={{ margin: 0, paddingLeft: 10, borderLeft: '3px solid var(--border)' }}><small>{L('Lis-lui cette phrase')} :</small><br />« {i.text} »</blockquote>
        <label className="c5-check"><input type="checkbox" checked={said[i.id] === true} onChange={e => setSaid(s => ({ ...s, [i.id]: e.target.checked }))} /><span>{L('La personne a dit oui elle-même')}</span></label>
        <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy || said[i.id] !== true} onClick={() => void act('sharing', { agreementId: i.id, grant: true, personSaidYes: true }).then(ok => { if (ok) setSaid(s => ({ ...s, [i.id]: false })); })}><Check size={15} />{L('Noter son oui')}</button></div>
      </>}
      {i.can.withdraw && <div className="c5-actions"><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void act('sharing', { agreementId: i.id, grant: false })}>{L('Elle retire son accord')}</button></div>}
    </li>)}</ul>
  </section>;
}
