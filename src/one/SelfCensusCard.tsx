import './lotBTerms';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ClipboardCheck, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';
import './censusTerms';
import { AGE_BANDS, DEMOGRAPHICS_CONSENT_TEXT, SEX_CHOICES, INCOME_BANDS, SINCE_CHOICES, UNKNOWN_ANSWER, UNKNOWN_NOTE, CALLBACK_SHARE_HINT, CALLBACK_CONSENT_TEXT, CALLBACK_PHONE_ERROR, normalizeSelfCensus, orientSelfCensus, selfCensusError, censusReceipt } from './selfCensus';
import { loadSelfCensus, submitSelfCensus, type SelfCensusView } from './selfCensus.functions';

/** PNRI step 1 « Secteur informel » : the entrepreneur censuses their own activity (CI only). */
/** `demo` : affichage de contrôle sans serveur ni enregistrement. */
export function SelfCensusCard({ demo }: { demo?: boolean } = {}) {
  const load = useServerFn(loadSelfCensus), submit = useServerFn(submitSelfCensus);
  const [signedOut, setSignedOut] = useState(false);
  const [saved, setSaved] = useState<SelfCensusView>(null);
  const [f, setF] = useState<Record<string, unknown>>({ firstName: '', activity: '', commune: '', since: '', income: '', helpers: 0, hasIdCard: false, consentInfo: false, consentReminders: false, consentShare: false, consentDemographics: false, sex: '', ageBand: '', consentCallback: false, callbackPhone: '' });
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false); const [step, setStep] = useState(0);
  useEffect(() => { if (demo) return; void load().then(r => { setSaved(r); if (r) setF(v => ({ ...v, ...r.answers, commune: r.commune, consentInfo: true, consentReminders: r.consentReminders, consentShare: r.consentShare })); }).catch(() => setSignedOut(true)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const v = normalizeSelfCensus(f);
  const o = orientSelfCensus(v);
  const set = (k: string, val: unknown) => setF(x => ({ ...x, [k]: val }));
  const send = async () => {
    const err = selfCensusError(v) || (v.consentCallback && !v.callbackPhone ? CALLBACK_PHONE_ERROR : ''); if (err) { setMsg(L(err)); return; }
    if (demo) { setMsg(L('Ton activité est recensée. Ce n’est pas une immatriculation.')); return; }
    setBusy(true);
    try { const r = await submit({ data: v }); setMsg(r.ok ? L('Ton activité est recensée. Ce n’est pas une immatriculation.') : L(r.message ?? 'Enregistrement impossible. Réessaie.')); if (r.ok) setSaved(await load()); }
    catch { setMsg(L('Enregistrement impossible. Réessaie.')); } finally { setBusy(false); }
  };
  const steps = ['Mon activité', 'Mes chiffres', 'Mon accord', 'Je vérifie'] as const;
  const stepError = (i: number) => {
    const e = selfCensusError(v) || (v.consentCallback && !v.callbackPhone ? CALLBACK_PHONE_ERROR : '');
    const at: Record<string, number> = { 'Écris ton prénom.': 0, 'Décris ton activité en quelques mots.': 0, 'Écris ta ville ou ta commune.': 0, 'Dis depuis quand tu exerces.': 1, 'Choisis ce que tu gagnes à peu près chaque mois.': 1, 'Indique combien de personnes t’aident (0 si tu es seul).': 1 };
    return e && (at[e] ?? 2) <= i ? e : '';
  };
  const next = () => { const e = stepError(step); if (e) { setMsg(L(e)); return; } setMsg(''); setStep(step + 1); };
  const chips = (k: string, list: readonly { id: string; label: string }[], none?: string) => <div className="pnri-chips" role="radiogroup">
    {none && <button type="button" role="radio" aria-checked={f[k] === ''} className="pnri-chip" onClick={() => set(k, '')}>{L(none)}</button>}
    {list.map(c => <button key={c.id} type="button" role="radio" aria-checked={f[k] === c.id} className="pnri-chip" onClick={() => set(k, c.id)}>{L(c.label)}</button>)}
  </div>;
  const label = (list: readonly { id: string; label: string }[], id: unknown) => L(list.find(c => c.id === id)?.label ?? '—');
  const helpers = Number(f['helpers']) || 0;
  const receipt = () => {
    if (!saved) return;
    const url = URL.createObjectURL(new Blob(['\ufeff', censusReceipt(saved, t => L(t))], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'recu-recensement-sankofa-one.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="pnri-census" aria-labelledby="pnri-census-title" data-testid="self-census">
    <h3 id="pnri-census-title"><ClipboardCheck size={20} aria-hidden /> {L('Je recense mon activité informelle')}</h3>
    {saved && <p className="pnri-census-done">✓ {L('Déjà recensée le')} {new Date(saved.updatedAt).toLocaleDateString('fr-FR')} · {L(saved.orientation.labels?.[0] ?? '')}</p>}
    {saved && <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal" onClick={receipt}><Download size={16} aria-hidden /> {L('Télécharger mon reçu de recensement')}</Button>}
    {signedOut ? <p><Link to="/">{L('Je me connecte')}</Link> {L('pour recenser mon activité, ou écris RECENSER sur WhatsApp.')}</p> : <>
      <ol className="pnri-steps" aria-label={L('Étapes')}>
        {steps.map((t, i) => <li key={t} aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined}>
          <button type="button" disabled={i > step} onClick={() => { setMsg(''); setStep(i); }}><span>{i < step ? '✓' : i + 1}</span>{L(t)}</button></li>)}
      </ol>
      {step === 0 && <div className="pnri-census-grid">
        <label>{L('Mon prénom')}<input value={String(f['firstName'])} onChange={e => set('firstName', e.target.value)} maxLength={40} autoComplete="given-name" /></label>
        <label>{L('Mon activité')}<input value={String(f['activity'])} onChange={e => set('activity', e.target.value)} maxLength={80} placeholder={L('ex. vente de pagnes')} /></label>
        <label>{L('Ma commune')}<input value={String(f['commune'])} onChange={e => set('commune', e.target.value)} maxLength={60} /></label>
      </div>}
      {step === 1 && <div className="pnri-q">
        <p className="pnri-q-t">{L('Depuis quand ?')}</p>{chips('since', SINCE_CHOICES)}
        <p className="pnri-q-t">{L('Ce que je gagne à peu près')}</p>{chips('income', INCOME_BANDS)}
        <p className="pnri-q-t">{L('Personnes qui m’aident')}</p>
        <div role="group" aria-label={L('Personnes qui m’aident')}>
        <div className="pnri-stepper">
          <button type="button" aria-label="−" onClick={() => set('helpers', Math.max(0, helpers - 1))}>−</button>
          <input type="number" inputMode="numeric" min={0} max={500} aria-label={L('Personnes qui m’aident')} value={f['helpers'] === UNKNOWN_ANSWER ? '' : helpers} onChange={e => set('helpers', Math.min(500, Math.max(0, Number(e.target.value) || 0)))} />
          <button type="button" aria-label="+" onClick={() => set('helpers', Math.min(500, helpers + 1))}>+</button>
        </div>
        <button type="button" className="pnri-chip" aria-pressed={f['helpers'] === UNKNOWN_ANSWER} onClick={() => set('helpers', UNKNOWN_ANSWER)}>{L('Je ne sais pas')}</button>
        </div>
      </div>}
      {step === 2 && <div className="pnri-q">
        <fieldset className="pnri-q"><legend className="pnri-q-t">{L('J’ai une CNI valide')}</legend>
          <div className="pnri-chips">
            {([{ value: true, label: 'Oui' }, { value: false, label: 'Non' }, { value: UNKNOWN_ANSWER, label: 'Je ne sais pas' }] as const).map(c =>
              <label key={c.label} className="pnri-chip"><input type="radio" name="census-id-card" checked={f['hasIdCard'] === c.value} onChange={() => set('hasIdCard', c.value)} /> {L(c.label)}</label>)}
          </div>
        </fieldset>
        {([['consentInfo', 'J’accepte que ces informations soient notées pour m’orienter et compter les activités informelles (chiffres globaux).'], ['consentReminders', 'Je veux recevoir jusqu’à 3 rappels pour avancer.'], ['consentShare', 'J’accepte que le guichet GUDE-PME voie ma fiche pour m’aider.']] as const).map(([k, t]) =>
          <label key={k} className="pnri-census-check"><input type="checkbox" checked={f[k] === true} onChange={e => set(k, e.target.checked)} /> <span>{L(t)}</span></label>)}
        {f['consentShare'] === true && <>
          <label className="pnri-census-check"><input type="checkbox" checked={f['consentCallback'] === true} onChange={e => set('consentCallback', e.target.checked)} /> <span>{L(CALLBACK_CONSENT_TEXT)}</span></label>
          {f['consentCallback'] === true && <label className="pnri-q-t">{L('Numéro où me rappeler')}
            <input type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={String(f['callbackPhone'] ?? '')} onChange={e => set('callbackPhone', e.target.value)} placeholder="+225 07 00 00 00 00" /></label>}
        </>}
        <details className="pnri-optional" open={f['consentDemographics'] === true}>
          <summary>{L('Questions facultatives')}</summary>
          <label className="pnri-census-check"><input type="checkbox" checked={f['consentDemographics'] === true} onChange={e => { const yes = e.target.checked; setF(x => ({ ...x, consentDemographics: yes, ...(yes ? {} : { sex: '', ageBand: '' }) })); }} /> <span>{L(DEMOGRAPHICS_CONSENT_TEXT)}</span></label>
          {f['consentDemographics'] === true && <>
            <p className="pnri-q-t">{L('Sexe')}</p>{chips('sex', SEX_CHOICES, 'Je préfère ne pas répondre')}
            <p className="pnri-q-t">{L('Tranche d’âge')}</p>{chips('ageBand', AGE_BANDS, 'Je préfère ne pas répondre')}
          </>}
        </details>
      </div>}
      {step === 3 && <div className="pnri-q">
        <dl className="pnri-review">
          <div><dt>{L('Mon prénom')}</dt><dd>{v.firstName}</dd></div>
          <div><dt>{L('Mon activité')}</dt><dd>{v.activity}</dd></div>
          <div><dt>{L('Ma commune')}</dt><dd>{v.commune}</dd></div>
          <div><dt>{L('Depuis quand ?')}</dt><dd>{label(SINCE_CHOICES, v.since)}</dd></div>
          <div><dt>{L('Ce que je gagne à peu près')}</dt><dd>{label(INCOME_BANDS, v.income)}</dd></div>
          <div><dt>{L('Personnes qui m’aident')}</dt><dd>{v.helpers === UNKNOWN_ANSWER ? L('Je ne sais pas') : v.helpers}</dd></div>
          <div><dt>{L('J’ai une CNI valide')}</dt><dd>{L(v.hasIdCard === UNKNOWN_ANSWER ? 'Je ne sais pas' : v.hasIdCard ? 'Oui' : 'Non')}</dd></div>
          <div><dt>{L('Être rappelé par le guichet')}</dt><dd>{v.consentCallback ? v.callbackPhone : L('Non')}</dd></div>
        </dl>
        {v.activity.length >= 2 && <p className="pnri-census-path"><strong>{L('Chemin proposé')} :</strong> {L(o.labels[0] ?? '')}. {L(o.note)}{o.toClarify && <> {L(UNKNOWN_NOTE)}{!v.consentShare && <> {L(CALLBACK_SHARE_HINT)}</>}</>}</p>}
      </div>}
      <div className="pnri-nav">
        {step > 0 && <Button type="button" variant="outline" className="h-auto" onClick={() => { setMsg(''); setStep(step - 1); }}>{L('Retour')}</Button>}
        {step < 3 ? <Button type="button" className="c5-btn h-auto" onClick={next}>{L('Continuer')}</Button>
          : <Button type="button" className="c5-btn h-auto whitespace-normal" disabled={busy} onClick={() => void send()}>{L(saved ? 'Mettre à jour mon recensement' : 'Je recense mon activité')}</Button>}
      </div>
      <span role="status" data-testid="census-msg" className="pnri-msg">{msg}</span>
    </>}
  </section>;
}
