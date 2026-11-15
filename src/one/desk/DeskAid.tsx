// Aide aux bénéficiaires d'une campagne : règles (formule, conditions, places et budget) et décision à deux personnes.
import { useState } from 'react';
import { Check, HandCoins } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { fcfa } from '../money';
import { AID_CONDITIONS, AID_CONDITION_LABEL, AID_MODES, AID_MODE_LABEL, TARGET_PUBLICS, TARGET_PUBLIC_LABEL, aidPolicyError, type AidAnswers, type AidCondition, type AidPolicy } from './aid';
import { day, errorText, type AidUsage, type AidView, type UnitRow } from './types';
import './aidTerms';

export type AidForm = { mode: AidPolicy['mode']; percent: string; amount: string; places: string; budget: string; funder: string; conditions: AidCondition[]; revenueCap: string; targetPublic: string; youthMaxAge: string };
export const emptyAid = (): AidForm => ({ mode: 'NONE', percent: '', amount: '', places: '', budget: '', funder: '', conditions: [], revenueCap: '', targetPublic: '', youthMaxAge: '35' });
const n = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(/[\s\u00A0\u202F]/g, '')));
export function aidFromForm(f: AidForm): AidPolicy {
  if (f.mode === 'NONE') return { mode: 'NONE' };
  const p: AidPolicy = { mode: f.mode, places: n(f.places), budget: n(f.budget), funder: f.funder.trim(), conditions: f.conditions };
  if (f.mode === 'PERCENT') p.percent = n(f.percent);
  if (f.mode === 'FIXED') p.amount = n(f.amount);
  if (f.conditions.includes('SMALL_REVENUE')) p.revenueCap = n(f.revenueCap);
  if (f.conditions.includes('TARGET_PUBLIC')) { p.targetPublic = f.targetPublic as AidPolicy['targetPublic']; if (f.targetPublic !== 'WOMEN') p.youthMaxAge = n(f.youthMaxAge); }
  return p;
}
export const formFromAid = (p?: AidPolicy): AidForm => !p || p.mode === 'NONE' ? emptyAid() : {
  mode: p.mode, percent: String(p.percent ?? ''), amount: String(p.amount ?? ''), places: String(p.places ?? ''), budget: String(p.budget ?? ''), funder: p.funder ?? '',
  conditions: p.conditions ?? [], revenueCap: String(p.revenueCap ?? ''), targetPublic: p.targetPublic ?? '', youthMaxAge: String(p.youthMaxAge ?? '35'),
};

export function aidSummary(p?: AidPolicy): string {
  if (!p || p.mode === 'NONE') return L('Pas d’aide');
  const what = p.mode === 'FREE' ? L('Tout est pris en charge') : p.mode === 'PERCENT' ? `${p.percent} % ${L('des frais pris en charge')}` : `${fcfa(p.amount ?? 0)} ${L('pris en charge')}`;
  return `${what} · ${L('financé par')} ${p.funder}`;
}

/** Formula, conditions and both limits of a campaign aid. */
export function AidPolicyFields({ value, onChange }: { value: AidForm; onChange: (f: AidForm) => void }) {
  const set = (patch: Partial<AidForm>) => onChange({ ...value, ...patch });
  const toggle = (c: AidCondition) => set({ conditions: value.conditions.includes(c) ? value.conditions.filter(x => x !== c) : [...value.conditions, c] });
  return <fieldset className="gd-aid-fields"><legend>{L('Aide aux bénéficiaires')}</legend>
    <label className="c5-field">{L('Formule')}<select className="c5-input" value={value.mode} onChange={e => set({ mode: e.target.value as AidForm['mode'] })}>{AID_MODES.map(m => <option key={m} value={m}>{L(AID_MODE_LABEL[m])}</option>)}</select></label>
    {value.mode !== 'NONE' && <>
      <div className="gd-grid">
        {value.mode === 'PERCENT' && <label className="c5-field">{L('Part prise en charge (%)')}<input className="c5-input" inputMode="numeric" value={value.percent} onChange={e => set({ percent: e.target.value })} /></label>}
        {value.mode === 'FIXED' && <label className="c5-field">{L('Montant par bénéficiaire')}<input className="c5-input" inputMode="numeric" value={value.amount} onChange={e => set({ amount: e.target.value })} /></label>}
        <label className="c5-field">{L('Qui finance l’aide')}<input className="c5-input" maxLength={120} placeholder={L('Ex. le programme ou le bailleur')} value={value.funder} onChange={e => set({ funder: e.target.value })} /></label>
        <label className="c5-field">{L('Nombre de places')}<input className="c5-input" inputMode="numeric" value={value.places} onChange={e => set({ places: e.target.value })} /></label>
        <label className="c5-field">{L('Budget total')}<input className="c5-input" inputMode="numeric" value={value.budget} onChange={e => set({ budget: e.target.value })} /></label>
      </div>
      <div className="gd-aid-conditions" role="group" aria-label={L('Conditions')}><span>{L('Conditions')}</span>
        {AID_CONDITIONS.map(c => <label key={c} className="c5-check"><input type="checkbox" checked={value.conditions.includes(c)} onChange={() => toggle(c)} /><span>{L(AID_CONDITION_LABEL[c])}</span></label>)}
      </div>
      <div className="gd-grid">
        {value.conditions.includes('SMALL_REVENUE') && <label className="c5-field">{L('Plafond de chiffre d’affaires par an')}<input className="c5-input" inputMode="numeric" value={value.revenueCap} onChange={e => set({ revenueCap: e.target.value })} /></label>}
        {value.conditions.includes('TARGET_PUBLIC') && <label className="c5-field">{L('Public visé')}<select className="c5-input" value={value.targetPublic} onChange={e => set({ targetPublic: e.target.value })}><option value="">{L('Choisir')}</option>{TARGET_PUBLICS.map(t => <option key={t} value={t}>{L(TARGET_PUBLIC_LABEL[t])}</option>)}</select></label>}
        {value.conditions.includes('TARGET_PUBLIC') && value.targetPublic && value.targetPublic !== 'WOMEN' && <label className="c5-field">{L('Âge maximum des jeunes')}<input className="c5-input" inputMode="numeric" value={value.youthMaxAge} onChange={e => set({ youthMaxAge: e.target.value })} /></label>}
      </div>
      {value.conditions.includes('TARGET_PUBLIC') && <p className="gd-note">{L('Sankofa One n’enregistre ni le sexe ni l’âge : l’agent confirme seulement que la personne fait partie du public visé.')}</p>}
      <p className="gd-note">{L('Une personne propose l’aide, une autre la valide. La part prise en charge est réglée par l’agence ; l’entrepreneur paie seulement le reste.')}</p>
    </>}
  </fieldset>;
}

/** Aid of every campaign: rules, places and budget used, and an editor for those who manage campaigns. */
export function CampaignAidPanel({ campaigns, usage, canEdit, onChanged }: { campaigns: UnitRow[]; usage: AidUsage[]; canEdit: boolean; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<AidForm>(emptyAid());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = campaigns.filter(c => c.active);
  if (!active.length) return null;
  async function save(u: UnitRow) {
    const aid = aidFromForm(form);
    const err = aidPolicyError(aid); if (err) { setError(L(err)); return; }
    setBusy(true); setError('');
    try { await request(`/v2/desk/units/${u.id}`, { method: 'POST', body: JSON.stringify({ details: { ...u.details, aid } }) }); setEditing(null); await onChanged(); }
    catch (x) { setError(errorText(x, L('Enregistrement impossible.'))); } finally { setBusy(false); }
  }
  return <section className="c5-panel" style={{ display: 'grid', gap: 8 }} aria-label={L('Aide aux bénéficiaires')}>
    <h2 className="c5-panel-title"><HandCoins size={17} /> {L('Aide aux bénéficiaires')}</h2>
    <ul className="gd-list">{active.map(c => { const p = c.details.aid; const u = usage.find(x => x.campaignId === c.id); return <li key={c.id} className="gd-item gd-aid-item">
      <div><strong>{c.name}</strong><small>{aidSummary(p)}</small>
        {p && p.mode !== 'NONE' && <small>{L('Places')} : {u?.places ?? 0} / {p.places} · {L('Budget')} : {fcfa(u?.budget ?? 0)} / {fcfa(p.budget ?? 0)}{p.conditions?.length ? ` · ${L('Conditions')} : ${p.conditions.map(x => L(AID_CONDITION_LABEL[x])).join(', ')}` : ''}</small>}
      </div>
      {canEdit && editing !== c.id && <button type="button" className="c5-btn secondary small" onClick={() => { setEditing(c.id); setForm(formFromAid(p)); setError(''); }}>{L(p && p.mode !== 'NONE' ? 'Modifier l’aide' : 'Prévoir une aide')}</button>}
      {editing === c.id && <div className="gd-aid-edit"><AidPolicyFields value={form} onChange={setForm} />
        {error && <p role="alert" className="gd-error">{error}</p>}
        <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void save(c)}>{L('Enregistrer')}</button><button type="button" className="c5-btn secondary" onClick={() => setEditing(null)}>{L('Annuler')}</button></div>
      </div>}
    </li>; })}</ul>
  </section>;
}

type Act = (action: string, body?: Record<string, unknown>) => Promise<boolean>;
/** The campaign aid on one beneficiary's file: propose (with the conditions confirmed), then another person validates or refuses. */
export function AidCard({ aid, act, busy }: { aid: AidView; act: Act; busy: boolean }) {
  const [answers, setAnswers] = useState<AidAnswers>({});
  const [note, setNote] = useState('');
  const p = aid.policy;
  const all = aid.checks.every(c => answers[c.id] === true);
  const step = (s: string, extra: Record<string, unknown> = {}) => act('aid', { step: s, note, ...extra }).then(ok => { if (ok) { setNote(''); setAnswers({}); } });
  return <section className="c5-panel" style={{ display: 'grid', gap: 10 }} aria-label={L('Aide de la campagne')}>
    <h2 className="c5-panel-title"><HandCoins size={17} /> {L('Aide de la campagne')} · {aid.campaign.name}</h2>
    <p className="gd-note">{aidSummary(p)} · {L('Places')} : {aid.usage.places} / {p.places} · {L('Budget')} : {fcfa(aid.usage.budget)} / {fcfa(p.budget ?? 0)}</p>
    <div className="gd-counters"><span className={`c5-badge ${aid.state === 'VALIDATED' ? 'accent' : ''}`}>{L(aid.stateLabel)}</span>
      {aid.covered > 0 && <span className="c5-badge">{L('Pris en charge')} : {fcfa(aid.covered)}</span>}
      {aid.state === 'NONE' && aid.estimate > 0 && <span className="c5-badge">{L('Aide prévue')} : {fcfa(aid.estimate)} / {fcfa(aid.withoutAid)}</span>}
    </div>
    {aid.opened && aid.state !== 'VALIDATED' && <p className="gd-note">{L('Le dossier est ouvert : ses frais sont fixés. L’aide se décide avant l’ouverture.')}</p>}
    {aid.can.propose && <div className="gd-aid-propose">
      {aid.checks.length > 0 && <div role="group" aria-label={L('Je confirme')} style={{ display: 'grid', gap: 6 }}><strong>{L('Je confirme')}</strong>
        {aid.checks.map(c => <label key={c.id} className="c5-check"><input type="checkbox" checked={answers[c.id] === true} onChange={e => setAnswers(a => ({ ...a, [c.id]: e.target.checked }))} /><span>{L(c.text)}</span></label>)}
      </div>}
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy || !all} onClick={() => void step('PROPOSED', { answers })}><Check size={15} />{L('Proposer l’aide')}</button></div>
    </div>}
    {aid.state === 'PROPOSED' && !aid.can.decide && <p className="gd-note">{L('Une autre personne doit valider : la direction, un responsable ou l’agent financier, jamais celui qui a proposé.')}</p>}
    {(aid.can.decide || aid.can.withdraw) && <div style={{ display: 'grid', gap: 8 }}>
      <label className="c5-field">{L('Note (obligatoire pour refuser)')}<input className="c5-input" maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="c5-actions">
        {aid.can.decide && <button type="button" className="c5-btn" disabled={busy} onClick={() => void step('VALIDATED')}><Check size={15} />{L('Valider l’aide')}</button>}
        {aid.can.decide && <button type="button" className="c5-btn secondary" disabled={busy || note.trim().length < 3} onClick={() => void step('REJECTED')}>{L('Refuser')}</button>}
        {aid.can.withdraw && <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void step('WITHDRAWN')}>{L('Retirer l’aide')}</button>}
      </div>
    </div>}
    {aid.history.length > 0 && <ul className="gd-docs">{aid.history.map(h => <li key={h.id}><span><strong>{L(h.label)}</strong>{h.amount ? ` · ${fcfa(h.amount)}` : ''}{h.note ? ` · ${h.note}` : ''}</span><small>{day(h.at)} · {h.by}</small></li>)}</ul>}
  </section>;
}
