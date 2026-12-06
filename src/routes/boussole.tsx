import { useLangRefresh } from '@/one/useUiLang';
import '@/one/lot3Terms';
import { useCountryTranslation } from '@/one/useCountryTranslation';
import '@/one/nationalFeesTerms';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, Copy, RotateCcw, UserRound } from 'lucide-react';
import { L, appLang } from '@/one/appI18n';
import { PublicShell, usePublicCountry, useSignedIn } from '@/one/v5/PublicShell';
import { publicNav, rememberSection, signedInNav, type C5Nav } from '@/one/v5/Shell';
import { loginHref } from '@/one/loginLink';
import { EDFE_URL } from '@/one/simulator';
import { countryPack } from '@/one/countries';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, payableTariff, type Rates } from '@/one/countryPresentation';
import { getRates } from '@/one/exchange.functions';
import { track } from '@/one/funnelTrack';
import { answer, boussole, nextQuestion, partnerSummary, questionPath, sanitizeAnswers, BOUSSOLE_QUESTIONS, BOUSSOLE_VERSION, SITUATION_LABEL, type BoussoleAnswers, type Cost, type Orientation, type RuleKind } from '@/one/boussole';
import '@/one/boussoleTerms';
import '@/one/boussole.css';

export const Route = createFileRoute('/boussole')({
  head: () => ({ meta: [
    { title: 'Boussole : trouve ta prochaine étape — Sankofa One' },
    { name: 'description', content: 'Quelques questions, moins de 3 minutes, gratuit et sans inscription : la Boussole Sankofa One te montre la prochaine démarche utile, ses conditions et ses coûts.' },
    { property: 'og:title', content: 'Boussole Sankofa One : ta prochaine étape en moins de 3 minutes' },
    { property: 'og:description', content: 'Informel, en création, déjà créée ou qui grandit : jusqu’à trois pistes expliquées, avec les règles et leurs sources.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: BoussolePage,
});

const STORE = 'sankofa.boussole';
const MAX_AGE = 30 * 864e5;
type Saved = { country: string; answers: BoussoleAnswers; at: number };
function readSaved(country: string): BoussoleAnswers | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Saved | null;
    if (!s || s.country !== country || typeof s.at !== 'number' || Date.now() - s.at > MAX_AGE) return null;
    const a = sanitizeAnswers(s.answers);
    return Object.keys(a).length ? a : null;
  } catch { return null; }
}
const save = (country: string, answers: BoussoleAnswers) => { try { localStorage.setItem(STORE, JSON.stringify({ country, answers, at: Date.now() } satisfies Saved)); } catch { /* storage unavailable */ } };
const forget = () => { try { localStorage.removeItem(STORE); } catch { /* storage unavailable */ } };
const day = (iso: string) => iso.split('-').reverse().join('/');
const RULE_KIND: Record<RuleKind, string> = { LAW: 'Texte de loi', OFFICIAL: 'Source officielle', SANKOFA: 'Règle Sankofa One' };
const ACTION: Record<Orientation['target'], string> = {
  entreprenant: 'Voir comment me déclarer', simulator: 'Je crée mon entreprise', country: 'Voir les démarches du pays', djeli: 'Poser une question',
  experts: 'Voir les professionnels', resume: 'Reprendre mon dossier', tax: 'Aller sur e-Impôts', manage: 'Ouvrir mon espace', secure: 'Ouvrir mon espace', grow: 'Ouvrir mon espace',
};

function BoussolePage() {
  useLangRefresh();
  const country = usePublicCountry();
  const signedIn = useSignedIn();
  useCountryTranslation(country, appLang());
  const [answers, setAnswers] = useState<BoussoleAnswers>({});
  const [saved, setSaved] = useState<BoussoleAnswers | null>(null);
  const [rates, setRates] = useState<Rates | null>(null);
  const [consent, setConsent] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setSaved(readSaved(country)); setAnswers({}); setConsent(false); }, [country]);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [currency]);

  const qid = nextQuestion(answers);
  const result = qid ? null : boussole(answers, country);
  const path = questionPath(answers);
  useEffect(() => { if (result) track('diagnostic_completed', { country, ruleset: BOUSSOLE_VERSION }); }, [Boolean(result)]);

  const choose = (value: string) => {
    if (!qid) return;
    if (!Object.keys(answers).length) track('diagnostic_started', { country, ruleset: BOUSSOLE_VERSION });
    const next = answer(answers, qid, value);
    setAnswers(next); save(country, next); setSaved(null);
  };
  const back = () => {
    const answered = path.filter(id => answers[id]);
    const last = answered[answered.length - 1];
    if (!last) return;
    const next = { ...answers }; delete next[last];
    setAnswers(next); save(country, next);
  };
  const restart = () => { forget(); setAnswers({}); setSaved(null); setConsent(false); setCopied(false); };

  const go = (o: Orientation) => {
    const q = `country=${country}`;
    const nav = (id: C5Nav) => (signedIn ? signedInNav(id, country) : publicNav(id, country));
    switch (o.target) {
      case 'entreprenant': window.location.href = `/entreprenant?${q}`; break;
      case 'simulator': window.location.href = `/simulateur?${q}&intention=${answers.stage === 'INFORMAL' ? 'exerce' : 'creer'}`; break;
      case 'country': window.location.href = `/pays/${country.toLowerCase()}`; break;
      case 'djeli': window.location.href = `/djeli?${q}`; break;
      case 'experts': window.location.href = `/annuaire?${q}`; break;
      case 'resume': if (signedIn) signedInNav('create', country); else { rememberSection('create'); window.location.href = loginHref(country, 'signin'); } break;
      case 'tax': window.open(EDFE_URL, '_blank', 'noopener,noreferrer'); break;
      default: nav(o.target);
    }
  };
  const price = (c: Cost) => {
    if (c.kind === 'QUOTE') return L('sur devis');
    if (c.local) return `${c.local === 'Gratuit' ? L('Gratuit') : c.local}${c.localNote ? ` · ${L(c.localNote)}` : ''}`;
    if (c.kind === 'TO_CONFIRM' || c.xof == null) return L('à confirmer auprès de l’organisme officiel');
    return `${c.from ? `${L('à partir de')} ` : ''}${payableTariff(country, c.xof, appLang(), rates)}${c.monthly ? ` ${L('par mois')}` : ''}`;
  };
  const copy = async () => {
    const text = result ? partnerSummary(result, consent, L) : null;
    if (!text) return;
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };

  const step = qid ? path.indexOf(qid) + 1 : path.length;
  const question = qid ? BOUSSOLE_QUESTIONS[qid] : null;

  return <PublicShell active="none">
    <section className="pg-hero">
      <p className="c5-eyebrow"><Compass size={14} aria-hidden /> {L('Boussole')}</p>
      <h1>{L('Trouve ta prochaine étape')}</h1>
      <p>{L('Quelques questions, moins de 3 minutes. Gratuit et sans inscription.')}</p>
    </section>

    {question ? <section className="c5-panel bsl-card" aria-live="polite">
      {saved && !Object.keys(answers).length ? <div className="c5-actions bsl-resume">
        <button type="button" className="c5-btn" onClick={() => { setAnswers(saved); setSaved(null); }}><RotateCcw size={16} aria-hidden />{L('Reprendre où j’en étais')}</button>
        <button type="button" className="c5-btn secondary" onClick={restart}>{L('Recommencer')}</button>
      </div> : null}
      <p className="bsl-step">{L('Question')} {step} / {path.length < 3 ? '3–4' : path.length}</p>
      <h2 className="c5-panel-title">{L(question.q)}</h2>
      <div className="c5-opts bsl-opts">{question.options.map(o => <button type="button" key={o.id} className="c5-opt" aria-pressed={answers[question.id] === o.id} onClick={() => choose(o.id)}>
        <span>{L(o.label)}{o.hint ? <small>{L(o.hint)}</small> : null}</span></button>)}</div>
      {step > 1 ? <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={back}><ArrowLeft size={15} aria-hidden />{L('Retour')}</button></div> : null}
    </section> : result ? <>
      <section className="c5-panel bsl-situation">
        <p className="c5-eyebrow">{L('Ta situation')}</p>
        <h2 className="c5-panel-title">{L(SITUATION_LABEL[result.situation])}</h2>
        <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={restart}><RotateCcw size={15} aria-hidden />{L('Recommencer')}</button></div>
      </section>

      <h2 className="bsl-h">{L('Pistes pour toi')}</h2>
      <ol className="bsl-grid">{result.orientations.map((o, i) => <li key={o.id} className={`c5-panel bsl-or${o.id === 'expert' && result.professional ? ' bsl-pro' : ''}`}>
        <span className="bsl-num" aria-hidden>{i + 1}</span>
        {o.id === 'expert' && result.professional ? <p className="c5-eyebrow"><UserRound size={13} aria-hidden /> {L('Conseillé en premier')}</p> : null}
        <h3>{L(o.title)}</h3>
        {o.id === 'expert' && result.professional ? result.professional.reasons.map(r => <p key={r}>{L(r)}</p>) : <p>{L(o.why)}</p>}
        {o.authority ? <p className="bsl-auth">{L('Organisme officiel')} : {o.authority}</p> : null}
        <h4>{L('Conditions')}</h4>
        <ul className="pg-list">{o.conditions.map(c => <li key={c}><Check size={14} aria-hidden />{L(c)}</li>)}</ul>
        <h4>{L('Coûts connus')}</h4>
        <dl className="bsl-costs">{o.costs.map(c => c.kind === 'FREE' ? <div key={c.label} className="bsl-free"><dt>{L(c.label)}</dt></div> : <div key={c.label}><dt>{L(c.label)}</dt><dd>{price(c)}</dd></div>)}</dl>
        {o.target === 'tax' ? <a className="c5-btn" href={EDFE_URL} target="_blank" rel="noopener noreferrer">{L(ACTION[o.target])}<ArrowRight size={15} aria-hidden /></a>
          : <button type="button" className="c5-btn" onClick={() => go(o)}>{L(ACTION[o.target])}<ArrowRight size={15} aria-hidden /></button>}
      </li>)}</ol>

      <section className="c5-panel" aria-labelledby="bsl-why">
        <h2 id="bsl-why" className="c5-panel-title"><BookOpen size={18} aria-hidden /> {L('Pourquoi ce résultat')}</h2>
        {result.rules.length ? <ul className="bsl-rules">{result.rules.map(r => <li key={r.id}>
          <span className="bsl-kind">{L(RULE_KIND[r.kind])}</span>
          <p>{L(r.text)}</p>
          <small>{L(r.source)} · {L('source du')} {day(r.sourceDate)}</small>
        </li>)}</ul> : null}
        <p className="bsl-meta">{L('Ce résultat est une orientation, pas un avis juridique.')} {L('Version des règles')} : {result.version} · {L('sources revues le')} {day(result.sourcesChecked)}.</p>
        <p className="bsl-meta">{L('Tes réponses restent sur cet appareil. Elles ne sont envoyées à personne.')}</p>
      </section>

      <section className="c5-panel" aria-labelledby="bsl-share">
        <h2 id="bsl-share" className="c5-panel-title">{L('Partager avec un professionnel')}</h2>
        <label className="bsl-consent"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setCopied(false); }} /> <span>{L('J’accepte de partager ce résumé avec le professionnel de mon choix.')}</span></label>
        <div className="c5-actions"><button type="button" className="c5-btn secondary" disabled={!consent} onClick={() => void copy()}><Copy size={15} aria-hidden />{copied ? L('Résumé copié') : L('Copier mon résumé')}</button></div>
      </section>
    </> : null}
  </PublicShell>;
}
