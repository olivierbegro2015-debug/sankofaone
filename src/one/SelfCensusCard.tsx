import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';
import { AGE_BANDS, DEMOGRAPHICS_CONSENT_TEXT, SEX_CHOICES, INCOME_BANDS, SINCE_CHOICES, normalizeSelfCensus, orientSelfCensus, selfCensusError } from './selfCensus';
import { loadSelfCensus, submitSelfCensus, type SelfCensusView } from './selfCensus.functions';

/** PNRI step 1 « Secteur informel » : the entrepreneur censuses their own activity (CI only). */
export function SelfCensusCard() {
  const load = useServerFn(loadSelfCensus), submit = useServerFn(submitSelfCensus);
  const [signedOut, setSignedOut] = useState(false);
  const [saved, setSaved] = useState<SelfCensusView>(null);
  const [f, setF] = useState<Record<string, unknown>>({ firstName: '', activity: '', commune: '', since: '', income: '', helpers: 0, hasIdCard: false, consentInfo: false, consentReminders: false, consentShare: false, consentDemographics: false, sex: '', ageBand: '' });
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { void load().then(r => { setSaved(r); if (r) setF(v => ({ ...v, ...r.answers, commune: r.commune, consentInfo: true, consentReminders: r.consentReminders, consentShare: r.consentShare })); }).catch(() => setSignedOut(true)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const v = normalizeSelfCensus(f);
  const o = orientSelfCensus(v);
  const set = (k: string, val: unknown) => setF(x => ({ ...x, [k]: val }));
  const send = async () => {
    const err = selfCensusError(v); if (err) { setMsg(L(err)); return; }
    setBusy(true);
    try { const r = await submit({ data: v }); setMsg(r.ok ? L('Ton activité est recensée. Ce n’est pas une immatriculation.') : L(r.message ?? 'Enregistrement impossible. Réessaie.')); if (r.ok) setSaved(await load()); }
    catch { setMsg(L('Enregistrement impossible. Réessaie.')); } finally { setBusy(false); }
  };
  return <section className="pnri-census" aria-labelledby="pnri-census-title" data-testid="self-census">
    <h3 id="pnri-census-title"><ClipboardCheck size={18} aria-hidden /> {L('Je recense mon activité informelle')}</h3>
    {saved && <p className="pnri-census-done">{L('Déjà recensée le')} {new Date(saved.updatedAt).toLocaleDateString('fr-FR')} · {L(saved.orientation.labels?.[0] ?? '')}</p>}
    {signedOut ? <p><Link to="/">{L('Je me connecte')}</Link> {L('pour recenser mon activité, ou écris RECENSER sur WhatsApp.')}</p> : <>
      <div className="pnri-census-grid">
        <label>{L('Mon prénom')}<input value={String(f['firstName'])} onChange={e => set('firstName', e.target.value)} maxLength={40} /></label>
        <label>{L('Mon activité')}<input value={String(f['activity'])} onChange={e => set('activity', e.target.value)} maxLength={80} placeholder={L('ex. vente de pagnes')} /></label>
        <label>{L('Ma commune')}<input value={String(f['commune'])} onChange={e => set('commune', e.target.value)} maxLength={60} /></label>
        <label>{L('Depuis quand ?')}<select value={String(f['since'])} onChange={e => set('since', e.target.value)}><option value="">—</option>{SINCE_CHOICES.map(c => <option key={c.id} value={c.id}>{L(c.label)}</option>)}</select></label>
        <label>{L('Ce que je gagne à peu près')}<select value={String(f['income'])} onChange={e => set('income', e.target.value)}><option value="">—</option>{INCOME_BANDS.map(c => <option key={c.id} value={c.id}>{L(c.label)}</option>)}</select></label>
        <label>{L('Personnes qui m’aident')}<input type="number" min={0} max={500} value={Number(f['helpers'])} onChange={e => set('helpers', Number(e.target.value))} /></label>
      </div>
      {([['hasIdCard', 'J’ai une CNI valide'], ['consentInfo', 'J’accepte que ces informations soient notées pour m’orienter et compter les activités informelles (chiffres globaux).'], ['consentReminders', 'Je veux recevoir jusqu’à 3 rappels pour avancer.'], ['consentShare', 'J’accepte que le guichet GUDE-PME voie ma fiche pour m’aider.']] as const).map(([k, t]) =>
        <label key={k} className="pnri-census-check"><input type="checkbox" checked={f[k] === true} onChange={e => set(k, e.target.checked)} /> {L(t)}</label>)}
      <fieldset className="min-w-0 border-0 p-0">
        <legend>{L('Questions facultatives')}</legend>
        <label className="pnri-census-check"><input type="checkbox" checked={f['consentDemographics'] === true} onChange={e => { const yes = e.target.checked; setF(x => ({ ...x, consentDemographics: yes, ...(yes ? {} : { sex: '', ageBand: '' }) })); }} /> {L(DEMOGRAPHICS_CONSENT_TEXT)}</label>
        {f['consentDemographics'] === true && <div className="pnri-census-grid">
          <label>{L('Sexe')}<select value={String(f['sex'])} onChange={e => set('sex', e.target.value)}><option value="">{L('Je préfère ne pas répondre')}</option>{SEX_CHOICES.map(c => <option key={c.id} value={c.id}>{L(c.label)}</option>)}</select></label>
          <label>{L('Tranche d’âge')}<select value={String(f['ageBand'])} onChange={e => set('ageBand', e.target.value)}><option value="">{L('Je préfère ne pas répondre')}</option>{AGE_BANDS.map(c => <option key={c.id} value={c.id}>{L(c.label)}</option>)}</select></label>
        </div>}
      </fieldset>
      {v.activity.length >= 2 && <p className="pnri-census-path"><strong>{L('Chemin proposé')} :</strong> {L(o.labels[0] ?? '')}. {L(o.note)}</p>}
      <Button type="button" className="c5-btn h-auto whitespace-normal" disabled={busy} onClick={() => void send()}>{L(saved ? 'Mettre à jour mon recensement' : 'Je recense mon activité')}</Button>
      <span role="status" data-testid="census-msg"> {msg}</span>
    </>}
  </section>;
}
