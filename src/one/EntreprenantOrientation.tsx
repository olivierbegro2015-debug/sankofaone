// CDC e-Entreprenant WEB/MOBILE 02–03: five questions, one at a time, autosaved, with « Je ne sais pas »,
// then an explainable result that never claims an official status.
import './entreprenantTerms';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, MessageCircle, ShieldCheck } from 'lucide-react';
import { L } from './appI18n';
import { COUNTRIES } from './countries';
import { COMPANY } from './legal';
import { QUESTIONS, REGULATED_OPTIONS, SOLO_OPTIONS, canPrepare, qualifyEntreprenant, sanitizeAnswers, type Answers, type Solo, type YesNo } from './entrepreneurStatus';

export const ORIENTATION_KEY = 'sankofa.entreprenant.v1';
type Draft = { step: number; answers: { [K in keyof Answers]?: Answers[K] | undefined } };

export function readOrientation(): Answers | null {
  try { const d = JSON.parse(localStorage.getItem(ORIENTATION_KEY) ?? 'null') as Draft | null; return d ? sanitizeAnswers(d.answers) : null; } catch { return null; }
}
export function clearOrientation() { try { localStorage.removeItem(ORIENTATION_KEY); } catch { /* ignore */ } }

type Props = { initialCountry?: string; onPrepare: (answers: Answers) => void; onChooseForm?: (form: string, answers: Draft['answers']) => void; prepareLabel?: string };

export function EntreprenantOrientation({ initialCountry = 'CI', onPrepare, onChooseForm, prepareLabel }: Props) {
  const [draft, setDraft] = useState<Draft>({ step: 0, answers: { country: initialCountry } });
  const [loaded, setLoaded] = useState(false);
  const [revenueText, setRevenueText] = useState('');
  // Brouillon local : reprise après coupure réseau ou fermeture (T07).
  useEffect(() => {
    try { const d = JSON.parse(localStorage.getItem(ORIENTATION_KEY) ?? 'null') as Draft | null; if (d && typeof d.step === 'number') { setDraft(d); if (typeof d.answers.revenue === 'number') setRevenueText(String(d.answers.revenue)); } } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(ORIENTATION_KEY, JSON.stringify(draft)); } catch { /* ignore */ } }, [draft, loaded]);

  const a = draft.answers;
  const set = (patch: Draft['answers'], next?: number) => setDraft(d => ({ step: next ?? d.step, answers: { ...d.answers, ...patch } }));
  const go = (step: number) => setDraft(d => ({ ...d, step }));
  const complete = sanitizeAnswers(a);
  const result = draft.step >= 5 && complete ? qualifyEntreprenant(complete) : null;

  const choice = <T extends string>(options: [T, string][], value: T | undefined, onPick: (v: T) => void) =>
    <div className="c5-choice ent-choice" role="radiogroup">{options.map(([v, label]) => <button key={v} type="button" role="radio" aria-checked={value === v} className={`c5-check ${value === v ? 'on' : ''}`} onClick={() => onPick(v)}>{L(label)}</button>)}</div>;

  if (result && complete) {
    const tone = result.outcome === 'POTENTIAL' ? '' : 'warm';
    return <section className="c5-panel ent-orientation" aria-live="polite">
      <p className="c5-eyebrow">{L('Résultat de l’orientation')}</p>
      <h2 className="c5-panel-title">{L(result.title)} <span className={`c5-badge ${tone}`}>{L(result.outcome === 'POTENTIAL' ? 'À confirmer' : result.outcome === 'REVIEW' ? 'Vérification nécessaire' : 'Autre parcours')}</span></h2>
      <h3 className="ent-h">{L('Pourquoi')}</h3>
      <ul className="ent-list">{result.reasons.map(r => <li key={r}>{L(r)}</li>)}</ul>
      <ul className="ent-list ent-reserves">{result.reserves.map(r => <li key={r}><ShieldCheck size={14} /> {L(r)}</li>)}</ul>
      {result.alternatives.length > 0 && <><h3 className="ent-h">{L(canPrepare(result) ? 'Comparer avec' : 'Parcours conseillés')}</h3>
        <div className="c5-actions">{result.alternatives.map(alt => onChooseForm
          ? <button key={alt.form} type="button" className="c5-btn secondary small" onClick={() => onChooseForm(alt.form, a)}>{L(alt.label)}</button>
          : <a key={alt.form} className="c5-btn secondary small" href={`/simulateur?pays=${complete.country}`}>{L(alt.label)}</a>)}</div></>}
      <div className="c5-actions">
        {canPrepare(result) && <button type="button" className="c5-btn" onClick={() => onPrepare(complete)}>{L(prepareLabel ?? 'Préparer mon dossier')} <ArrowRight size={16} /></button>}
        <a className="c5-btn secondary" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} />{L('Parler à un conseiller')}</a>
        <button type="button" className="c5-btn secondary" onClick={() => go(0)}><ArrowLeft size={16} />{L('Modifier mes réponses')}</button>
      </div>
      <p className="c5-note">{canPrepare(result) && <>{L('Règles')} {result.ruleset} · </>}{L('Conseillers LEGALIS AFRICA : du lundi au vendredi, 8 h - 18 h. En dehors de ces horaires, ton brouillon reste enregistré.')}</p>
    </section>;
  }

  const step = Math.min(draft.step, 4);
  const canNext = [Boolean(a.country), (a.activity ?? '').trim().length >= 2, Boolean(a.solo), a.revenue !== undefined, Boolean(a.regulated)][step];
  return <section className="c5-panel ent-orientation" aria-labelledby="ent-q">
    <p className="c5-eyebrow">{L('Question')} {step + 1}/5 · {L('Réponses enregistrées automatiquement')}</p>
    <div className="ent-progress" aria-hidden="true"><span style={{ width: `${(step + 1) * 20}%` }} /></div>
    <h2 id="ent-q" className="c5-panel-title">{L(QUESTIONS[step] ?? '')}</h2>
    {step === 0 && <label className="c5-field">{L('Pays')}<select value={a.country ?? ''} onChange={e => set({ country: e.target.value })}>{[...COUNTRIES].sort((x, y) => x.name.localeCompare(y.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
    {step === 1 && <label className="c5-field">{L('Ton activité en quelques mots')}<input value={a.activity ?? ''} maxLength={400} onChange={e => set({ activity: e.target.value })} placeholder={L('Ex. vente de pagnes, couture, réparation de téléphones')} /></label>}
    {step === 2 && choice<Solo>(SOLO_OPTIONS, a.solo, v => set({ solo: v }, 3))}
    {step === 3 && <>
      <label className="c5-field">{L('Montant approximatif par an (FCFA)')}<input inputMode="numeric" value={revenueText} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 13); setRevenueText(v); set({ revenue: v ? Number(v) : undefined }); }} placeholder="Ex. 3000000" /></label>
      <div className="c5-choice ent-choice"><button type="button" className={`c5-check ${a.revenue === 'UNKNOWN' ? 'on' : ''}`} aria-pressed={a.revenue === 'UNKNOWN'} onClick={() => { setRevenueText(''); set({ revenue: 'UNKNOWN' }, 4); }}>{L('Je ne sais pas')}</button></div>
    </>}
    {step === 4 && choice<YesNo>(REGULATED_OPTIONS, a.regulated, v => set({ regulated: v }, 5))}
    <div className="c5-actions">
      {step > 0 && <button type="button" className="c5-btn secondary" onClick={() => go(step - 1)}><ArrowLeft size={16} />{L('Retour')}</button>}
      <button type="button" className="c5-btn" disabled={!canNext} onClick={() => go(step + 1)}>{L(step === 4 ? 'Voir le résultat' : 'Continuer')} <ArrowRight size={16} /></button>
    </div>
    <p className="c5-note">{L('Aucune donnée personnelle n’est demandée à cette étape.')}</p>
  </section>;
}
