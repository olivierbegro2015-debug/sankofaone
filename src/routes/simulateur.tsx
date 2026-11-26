import { FORMALITIES } from '@/one/countryFormalities';
import { loginHref } from '@/one/loginLink';
import '@/one/lot12Terms';
import '@/one/lot3Terms';
import '@/one/v5/strings';
import '@/one/v5/plainTerms';
import { SiteFooter } from '@/one/SiteFooter';
import { entreprenantOffered } from '@/one/entrepreneurStatus';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useUrlCountry } from '@/one/useUrlCountry';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Compass, Building2, Check, CheckCircle2, Receipt, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { FlagImage } from '@/one/FlagImage';
import { Button } from '@/components/ui/button';
import logoImage from '@/assets/sankofa-one-logo-bright.webp';
import { QUESTIONS, LEGAL_FORMS, OTHER_STRUCTURES, RULESET_VERSION, QUOTE_KIND_LABEL, QUOTE_EXCLUSIONS, QUOTE_VALIDITY_DAYS, simulate, quote, fcfa, type Answers } from '@/one/simulator';
import '@/one/simulator.css';
import '@/one/simulatorResult.css';
import { C5Head, C5Shell, publicNav, type C5Nav } from '@/one/v5/Shell';
import { L } from '@/one/appI18n';
import { useCountryTranslation } from '@/one/useCountryTranslation';
import { useUiLang } from '@/one/useUiLang';
import { UI_LANGS, isUiLang } from '@/one/i18n';
import { SIM_WORDS, simQ, simA } from '@/one/simulatorI18n';
import { countryPack } from '@/one/countries';
import { CountrySelect } from '@/one/CountrySelect';
import { canUseIvorianFees, FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, localThreshold, NATIONAL_WORDS, type Rates } from '@/one/countryPresentation';
import { getRates } from '@/one/exchange.functions';
import { countryLocal } from '@/one/countryLocal';
import { NationalRequirements } from '@/one/NationalRequirements';
import { nationalQuote } from '@/one/countryGuide';
import { autoActsCountry } from '@/one/nationalLaw';
import { isStructure, structureView, type StructureCode } from '@/one/legalStructures';
import { orient } from '@/one/orientation';
import { INTENTS, PARTIAL_OPTIONS, SINCE_OPTIONS, type Intent } from '@/one/intake';
import { readIntake, track, trackUx, updateIntake } from '@/one/funnelTrack';
import { useVisitorPrefs } from '@/one/visitorPrefs';
import { SimTradPicker, TradLine, useSimTrad } from '@/one/SimTradLang';

const INTENT_PARAM = new Map<string, Intent>([
  ['exerce', 'ALREADY_OPERATING'],
  ['creer', 'NEW_ACTIVITY'],
  ['enregistree', 'ALREADY_REGISTERED'],
]);
type Stage = 'unsure' | 'intent' | 'since' | 'partial' | 'registered' | 'questions';
type Draft = {
  stage?: Stage;
  answers?: Answers;
  intent?: Intent | undefined;
  entryIntent?: Intent | undefined;
  entryCountry?: string | undefined;
};
const ENTRY_STAGE: Record<Intent, Stage> = {
  ALREADY_OPERATING: 'since',
  NEW_ACTIVITY: 'questions',
  ALREADY_REGISTERED: 'registered',
};

export const Route = createFileRoute('/simulateur')({
  head: () => ({
    meta: [
      { title: 'Simulateur juridique en 5 questions — Sankofa One' },
      { name: 'description', content: 'EI, SARL ou SAS ? 5 questions simples, résultat en moins de 60 secondes, sans inscription, puis crée ton entreprise avec Sankofa One.' },
      { property: 'og:title', content: 'Simulateur juridique en 5 questions — Sankofa One' },
      { property: 'og:description', content: 'Choisis ta forme juridique en 5 questions et lance la création de ton entreprise.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: SimulatorRoute,
});

function recordIntent(intent: Intent) {
  updateIntake({ intent });
  track('intent_selected');
  if (intent === 'NEW_ACTIVITY') track('diagnostic_started');
}

function SimulatorRoute() {
  const urlCountry = useUrlCountry();
  const rawIntent = useLocation({ select: ({ searchStr }) => new URLSearchParams(searchStr).get('intention') });
  const hasUrlIntent = Boolean(rawIntent);
  const urlIntent = rawIntent ? INTENT_PARAM.get(rawIntent) : undefined;
  const intentKey = urlIntent ?? (hasUrlIntent ? 'unknown' : 'default');
  return <Simulator key={`${urlCountry ?? ''}:${intentKey}`} urlCountry={urlCountry} urlIntent={urlIntent} hasUrlIntent={hasUrlIntent} />;
}

function Simulator({ urlCountry, urlIntent, hasUrlIntent }: { urlCountry: string | undefined; urlIntent: Intent | undefined; hasUrlIntent: boolean }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [rent, setRent] = useState(0);
  // Country from the address on the very first render (server included): no French flash before the official language.
  const visitor = useVisitorPrefs();
  const [pageCountry, setPageCountry] = useState(urlCountry && countryPack(urlCountry) ? urlCountry : visitor.country && countryPack(visitor.country) ? visitor.country : 'CI');
  // The simulator follows the selected country's official language unless the visitor picked another one for it.
  const { lang, setLang } = useUiLang(undefined, answers.country ?? pageCountry);
  const w = SIM_WORDS[lang];
  // French typography puts a space before the colon; the other languages do not.
  const colon = lang === 'fr' ? ' : ' : ': ';
  // A link with a known intent has the same starting screen in the server HTML and after hydration.
  const [stage, setStage] = useState<Stage>(urlIntent ? ENTRY_STAGE[urlIntent] : 'intent');
  const [intent, setIntent] = useState<Intent | undefined>(urlIntent);
  const chooseIntent = (i: Intent) => {
    setIntent(i);
    setStage(ENTRY_STAGE[i]);
    recordIntent(i);
  };
  useEffect(() => {
    if (urlCountry) return;
    try { const stored = sessionStorage.getItem('sankofa.country'); if (stored && countryPack(stored)) setPageCountry(stored); } catch { /* ignore */ }
  }, [urlCountry]);
  // Brouillon du test (sans donnée personnelle) gardé dans l’onglet : un rechargement reprend où on en était.
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    let draft: Draft | null = null;
    try { draft = JSON.parse(sessionStorage.getItem('sankofa.sim.draft') ?? 'null') as Draft | null; } catch { /* ignore */ }
    const sameEntry = urlIntent && draft?.entryIntent === urlIntent && draft.entryCountry === urlCountry;
    const draftCountry = draft?.entryCountry ?? draft?.answers?.country;
    const canResumeDirect = !hasUrlIntent && (!urlCountry || !draftCountry || draftCountry === urlCountry);
    if (draft && (sameEntry || canResumeDirect)) {
      if (draft.answers) setAnswers(draft.answers);
      if (draft.stage) setStage(draft.stage);
      const resumedIntent = draft.intent ?? urlIntent;
      const previousIntent = readIntake().intent;
      setIntent(resumedIntent ?? previousIntent);
      if (resumedIntent && resumedIntent !== previousIntent) updateIntake({ intent: resumedIntent });
    } else if (urlIntent) recordIntent(urlIntent);
    else setIntent(readIntake().intent);
    setDraftReady(true);
  }, [hasUrlIntent, urlCountry, urlIntent]);
  useEffect(() => {
    if (!draftReady) return;
    const draft: Draft = { stage, answers, intent, entryIntent: urlIntent, entryCountry: urlCountry };
    try { sessionStorage.setItem('sankofa.sim.draft', JSON.stringify(draft)); } catch { /* ignore */ }
  }, [draftReady, stage, answers, intent, urlIntent, urlCountry]);
  const selectedCountry = answers.country ?? pageCountry;
  useCountryTranslation(selectedCountry, lang);
  const national = NATIONAL_WORDS[lang];
  const local = countryLocal(selectedCountry, lang);
  const ivorian = canUseIvorianFees(selectedCountry);
  const ohada = countryPack(selectedCountry)?.ohada === true;
  const sim = useSimTrad(selectedCountry);
  const step = QUESTIONS.findIndex(q => !answers[q.id]);
  const done = step === -1;
  const result = done ? simulate(answers) : null;
  useEffect(() => { if (done) { track('diagnostic_completed', { country: selectedCountry, ruleset: RULESET_VERSION }); trackUx('ux_first_value_viewed', { country: selectedCountry, ruleset: RULESET_VERSION }); } }, [done]);
  const q = QUESTIONS[step];
  const recommendedForm = result ? LEGAL_FORMS.find(f => f.code === result.recommended) : undefined;
  const est = result && ivorian ? quote(result.recommended, { monthlyRent: rent }) : null;
  const nq = result && !ivorian ? nationalQuote(selectedCountry, result.recommended) : null;
  useEffect(() => { if (est) track('quote_viewed', { country: selectedCountry }); }, [Boolean(est)]);
  const nav = (id: C5Nav) => publicNav(id, selectedCountry);
  /** Sign-up (or, when already signed in, the Créer space) with the chosen legal form kept. */
  const formHref = (code?: string) => `/pays/${selectedCountry.toLowerCase()}?mode=signup${code ? `&structure=${code}` : ''}#acces`;
  const createHref = formHref(result?.recommended);
  const [rates, setRates] = useState<Rates | null>(null);
  const cur = countryPack(pageCountry)?.currency ?? 'XOF';
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[cur]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [cur]);
  /** Budget thresholds (500 000 / 2 000 000 FCFA) in the country's currency; generic wording until the rate loads. */
  const budgetLabel = (code: string) => {
    const lo = localThreshold(pageCountry, 500_000, lang, rates), hi = localThreshold(pageCountry, 2_000_000, lang, rates);
    if (!lo || !hi) return code === 'LT500K' ? national.small : code === '500K2M' ? national.medium : national.large;
    const B = ({ fr: ['Moins de {a}', '{a} à {b}', 'Plus de {b}'], en: ['Less than {a}', '{a} to {b}', 'More than {b}'], pt: ['Menos de {a}', '{a} a {b}', 'Mais de {b}'], es: ['Menos de {a}', '{a} a {b}', 'Más de {b}'], ar: ['أقل من {a}', 'من {a} إلى {b}', 'أكثر من {b}'] } as Record<string, string[]>)[lang] ?? [];
    return (B[code === 'LT500K' ? 0 : code === '500K2M' ? 1 : 2] ?? '').replace('{a}', lo).replace('{b}', hi);
  };
  return <C5Shell active="create" country={selectedCountry} onNav={nav} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    {stage === 'intent' ? <>
      <C5Head eyebrow={L('Test rapide · sans compte')} title={L('Aujourd’hui, tu veux…')} sub={L('Choisis ta situation. Pas besoin de papiers ni de payer.')} />
      <section className="c5-panel"><div className="c5-opts c5-intents">{INTENTS.map(i => <button type="button" key={i.id} className={`c5-opt ${intent === i.id ? 'active' : ''}`} onClick={() => chooseIntent(i.id)}><span>{L(i.title)}<small>{L(i.text)}</small></span></button>)}</div>
        <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => setStage('unsure')}><Compass size={15} aria-hidden />{L('Je ne sais pas')}</button></div></section>
    </> : stage === 'unsure' ? <>
      <C5Head eyebrow={L('Ta situation')} title={L('Vérifions d’abord ta situation')} sub={L('Pas besoin de papiers ni de payer.')} />
      <section className="c5-panel"><ul>{orient('UNSURE', pageCountry).reasons.map(r => <li key={r}>{L(r)}</li>)}</ul>
        <div className="c5-actions"><a className="c5-btn" href={orient('UNSURE', pageCountry).href}><Compass size={16} aria-hidden />{L('Trouve ta prochaine étape')}</a><button type="button" className="c5-btn secondary" onClick={() => setStage('intent')}><ArrowLeft size={15} />{w.prev}</button></div></section>
    </> : stage === 'since' || stage === 'partial' ? <>
      <C5Head eyebrow={`${L('J’ai une activité')} · ${stage === 'since' ? 1 : 2}/2 · ${L('facultatif')}`} title={L(stage === 'since' ? 'Depuis quand as-tu ton activité ?' : 'As-tu déjà un document officiel ?')} sub={L('Ta réponse nous aide à préparer ton dossier.')} />
      <section className="c5-panel" aria-live="polite">
        <div className="c5-opts">{(stage === 'since' ? SINCE_OPTIONS : PARTIAL_OPTIONS).map(([code, label]) => <button type="button" className="c5-opt" key={code} onClick={() => { if (stage === 'since') { updateIntake({ since: code as never }); setStage('partial'); } else { updateIntake({ partial: code as never }); setStage('questions'); track('diagnostic_started'); } }}>{L(label)}</button>)}</div>
        <div className="c5-actions"><button className="c5-btn secondary small" onClick={() => setStage(stage === 'since' ? 'intent' : 'since')}><ArrowLeft size={15} />{w.prev}</button><button className="c5-btn secondary small" onClick={() => { if (stage === 'since') setStage('partial'); else { setStage('questions'); track('diagnostic_started'); } }}>{L('Passer')}</button></div>
      </section>
    </> : stage === 'registered' ? <>
      <C5Head eyebrow={L('Entreprise déjà enregistrée')} title={L('Ajoute ton entreprise')} sub={L(ohada ? 'Inscris-toi, ajoute ton entreprise et ton RCCM. L’équipe vérifie, puis c’est prêt.' : 'Inscris-toi, puis ajoute ton entreprise et son numéro d’immatriculation. L’équipe vérifie ton dossier.')} />
      <section className="c5-panel"><div className="c5-actions"><a className="c5-btn" href={createHref}><Building2 size={16} />{L('Ajouter mon entreprise')}</a><button className="c5-btn secondary" onClick={() => setStage('intent')}><ArrowLeft size={15} />{w.prev}</button></div></section>
    </> : !done && q ? <>
      <C5Head eyebrow={`${L('Test rapide · sans compte')} · ${w.question} ${step + 1}/${QUESTIONS.length}`} title={simQ(lang, q.id, q.q)} sub={w.pitch} />
      <ol className="c5-steps c5-steps-5" aria-label={L('Progression')}>{QUESTIONS.map((x, i) => <li key={x.id} className={i < step ? 'done' : i === step ? 'now' : ''}>{i + 1}</li>)}</ol>
      {q.id !== 'country' && <SimTradPicker country={selectedCountry} langs={sim.langs} lang={sim.lang} setLang={sim.setLang} trad={sim.trad} />}
      {q.id !== 'country' && <TradLine trad={sim.trad} fr={q.q} as="p" />}
      <section className="c5-panel" aria-live="polite">
        {q.id === 'country' ? <><CountrySelect label={w.question} value={pageCountry.toLowerCase()} onChange={code => setPageCountry(code.toUpperCase())} /><div className="c5-actions"><button className="c5-btn" onClick={() => { try { sessionStorage.setItem('sankofa.country', pageCountry); } catch { /* ignore */ } updateIntake({ country: pageCountry, ruleset: RULESET_VERSION }); setAnswers(a => ({ ...a, country: pageCountry })); }}>{L('Continuer')} →</button></div></>
        : <div className="c5-opts">{q.a.map(([code, label]) => <button type="button" className="c5-opt" key={code} onClick={() => setAnswers(a => ({ ...a, [q.id]: code }))}>{q.id === 'budget' && countryPack(pageCountry)?.currency !== 'XOF' && code !== 'UNSURE' ? budgetLabel(code) : simA(lang, q.id, code, label)}<TradLine trad={sim.trad} fr={label} /></button>)}</div>}
        <div className="c5-actions"><button className="c5-btn secondary small" onClick={() => { const prev = QUESTIONS[step - 1]?.id; if (!prev) { setStage(intent === 'ALREADY_OPERATING' ? 'partial' : 'intent'); return; } setAnswers(a => { const n = { ...a }; delete n[prev]; return n; }); }}><ArrowLeft size={15} />{w.prev}</button>{q.id !== 'country' && <a className="c5-btn secondary small" href={`/djeli?country=${pageCountry}`}><Sparkles size={15} aria-hidden />{L('Demander à Djeli')}</a>}</div>
      </section>
      {(entreprenantOffered(selectedCountry) || autoActsCountry(selectedCountry) || ohada) && <details className="c5-more sim-other"><summary>{L('Tu crées autre chose ? Association, SCI, entreprenant…')}</summary>
        {entreprenantOffered(selectedCountry) && <section className="c5-panel c5-panel-head"><div><h2 className="c5-panel-title">{L('Tu travailles seul(e) ? Le statut d’entreprenant, en 5 questions')}</h2><p className="c5-note">{L('Déclaration d’activité sans frais prévue par l’OHADA. Résultat indicatif, vérifié par un juriste.')}</p></div><a className="c5-btn secondary small" href={`/entreprenant?pays=${selectedCountry}`}>{L('Vérifier')} →</a></section>}
        {autoActsCountry(selectedCountry) && <section className="c5-panel c5-panel-head"><div><h2 className="c5-panel-title">{L(selectedCountry === 'CI' ? 'Tu crées une association, une ONG ou une fondation ?' : 'Tu crées une association ou une ONG ?')}</h2></div><a className="c5-btn secondary small" href={`/osc?pays=${selectedCountry}`}>{L('Créer mon OSC')} →</a></section>}
        {ohada && <section className="c5-panel c5-panel-head"><div><h2 className="c5-panel-title">{L('Tu crées une SCI, un GIE, une succursale ou un bureau de représentation ?')}</h2><p className="c5-note">{L(selectedCountry === 'CI' ? 'Pièces et frais publiés par le CEPICI, avec leurs sources.' : 'Base OHADA ; pièces et frais du guichet national à confirmer.')}</p></div><div className="c5-actions">{OTHER_STRUCTURES.filter(f => isStructure(f.code)).map(f => <a key={f.code} className="c5-btn secondary small" href={formHref(f.code)}>{f.code === 'BUREAU_REP' ? L('Bureau de représentation') : f.code === 'SUCCURSALE' ? L('Succursale') : f.code}</a>)}</div></section>}
      </details>}
    </> : result && <>
      <section className="sim-verdict" aria-labelledby="sim-verdict-title">
        <div className="sim-verdict-main">
          <p className="sim-verdict-eyebrow"><Sparkles size={14} aria-hidden />{L('Notre conseil')}</p>
          <h1 id="sim-verdict-title" className="sim-verdict-title">{w.suggested} {ohada ? <em className="sim-code">{result.recommended}</em> : <em>{national.create}</em>}</h1>
          {ohada && recommendedForm && <p className="sim-verdict-name">{L(recommendedForm.name)} · {L(recommendedForm.who)}</p>}
          <ul className="sim-verdict-meta">
            {intent && <li>{L('Ta situation')}{colon}{L(INTENTS.find(i => i.id === intent)?.title ?? '')}</li>}<li><FlagImage code={selectedCountry} className="sim-verdict-flag" eager />{countryPack(selectedCountry)?.name}</li>
            <li>{countryPack(selectedCountry)?.currency}</li>
            <li><ShieldCheck size={13} aria-hidden />{L('Conseil, pas une décision officielle')}</li>
            <li>{selectedCountry === 'CI' ? result.rulesetVersion : result.rulesetVersion.replace(/^CI-/, '')}</li>
          </ul>
        </div>
        {ohada && <div className="sim-verdict-seal" aria-hidden><span>{result.recommended}</span></div>}
      </section>
      <div className="c5-split sim-result">
        <section className="c5-panel sim-why">
          {ohada && (result.reasons.length > 0 || result.alternative) && <>
            <div className="sim-block-head"><h2 className="c5-panel-title">{L('Pourquoi ce choix')}</h2>{result.alternative && <span className="sim-alt">{w.alt}{colon}<b>{result.alternative}</b></span>}</div>
            <ul className="sim-reasons">{result.reasons.map(r => <li key={r}><CheckCircle2 size={17} aria-hidden /><span>{r}<TradLine trad={sim.trad} fr={r} /></span></li>)}</ul>
          </>}
          <h2 className="c5-panel-title">{w.stepsT}</h2>
          <ol className="sim-steps">{(ivorian ? result.steps : ohada && result.recommended === 'EI' ? soleTraderSteps(selectedCountry) : local.steps).map((st, i) => <li key={st}><b>{i + 1}</b><span>{L(st)}<TradLine trad={sim.trad} fr={st} /></span></li>)}</ol>
          {!ivorian && <NationalRequirements country={selectedCountry} lang={lang} showFees={!nq} />}
        </section>
        <aside className="c5-panel sim-fees">
          {(intent === 'ALREADY_OPERATING' || w.frNote) && <div className="sim-before">
            <h2 className="c5-panel-title">{L('Avant de continuer')}</h2>
            {intent === 'ALREADY_OPERATING' && <p className="sim-small">{L('Tu as déjà une activité : ce test t’aide à créer ton entreprise. Ce n’est pas une décision officielle.')}</p>}
            {w.frNote && <p className="sim-small">{w.frNote}</p>}
          </div>}
          {est && <>
            <h2 className="c5-panel-title sim-fees-title"><Receipt size={18} aria-hidden />{w.fees}</h2>
            <label className="c5-field sim-rent" htmlFor="sim-rent">{L('Loyer du local, par mois')}<input id="sim-rent" type="number" min={0} max={1e12} step={1000} value={rent || ''} placeholder="Ex. 100 000" onChange={e => setRent(Math.min(1e12, Math.max(0, Number(e.target.value) || 0)))} /></label>
            <div className="sim-quote">{(['REGLEMENTAIRE', 'CONDITIONNEL', 'HONORAIRES'] as const).filter(k => est.lines.some(l => l.kind === k)).map(k => <div key={k} className="sim-quote-group"><p className="sim-quote-kind">{L(QUOTE_KIND_LABEL[k])}</p>{est.lines.filter(l => l.kind === k).map(l => <div className="sim-quote-row" key={l.label}><span>{L(l.label)}</span><span className="sim-amount">{fcfa(l.amount)}</span></div>)}</div>)}</div>
            <div className="sim-total"><span>{w.total}</span><strong>{fcfa(est.total)}</strong></div>
            <p className="sim-small">{L('Prix approximatif en FCFA, valable')} {QUOTE_VALIDITY_DAYS} {L('jours')}</p>
            <p className="sim-small"><b>{L('Non inclus')} :</b> {QUOTE_EXCLUSIONS.map(x => L(x)).join(' · ')}</p>
          </>}
          {!est && nq && <>
            <h2 className="c5-panel-title sim-fees-title"><Receipt size={18} aria-hidden />{w.fees}</h2>
            <div className="sim-quote"><div className="sim-quote-group"><p className="sim-quote-kind">{L('Frais officiels publiés')}</p>{nq.lines.map(l => <div className="sim-quote-row" key={l.label}><span>{L(l.label)}{l.note ? <small> · {L(l.note)}</small> : null}</span><span className="sim-amount">{l.amount === 'Gratuit' ? L('Gratuit') : L(l.amount)}</span></div>)}</div>
              <div className="sim-quote-group"><p className="sim-quote-kind">{L('Honoraires Sankofa One')}</p><div className="sim-quote-row"><span>{L('Préparation et dépôt du dossier')}</span><span className="sim-amount">{localTariff(selectedCountry, nq.sankofaFcfa, lang, rates)}</span></div></div></div>
            <p className="sim-small">{L('Frais de l’organisme selon ta situation : ils ne s’additionnent pas toujours.')} {nq.url && <a href={nq.url} target="_blank" rel="noreferrer">{L('Barème officiel')}</a>}</p>
          </>}
          <div className="sim-cta"><a className="c5-btn" href={createHref}><Building2 size={16} />{L('Je crée mon entreprise')}</a><button className="c5-btn secondary" onClick={() => setAnswers({})}><RotateCcw size={15} />{w.restart}</button></div>
        </aside>
      </div>
      {ohada && <><h2 className="c5-section-title sim-section-title">{w.others}</h2>
        <div className="c5-cards sim-forms-grid">{LEGAL_FORMS.map(f => { const on = result?.recommended === f.code; return <article key={f.code} className={`c5-card sim-form ${on ? 'sim-form-on' : ''}`}>{on && <span className="sim-form-flag"><Sparkles size={12} aria-hidden />{L('Suggérée pour toi')}</span>}<span className="c5-badge">{f.code}</span><h3>{f.name}</h3><p className="sim-form-who">{f.who}</p><p className="sim-pro"><Check size={14} aria-hidden /><span>{f.pros}</span></p><p className="sim-con"><AlertTriangle size={14} aria-hidden /><span>{f.cons}</span></p><div className="c5-card-foot"><a className={`c5-btn small ${on ? '' : 'secondary'}`} href={formHref(f.code)}>{w.createShort}</a></div></article>; })}</div></>}
      {ohada && <><h2 className="c5-section-title">{L('SCI, GIE, succursale, bureau de représentation')}</h2>
        <div className="c5-cards">{OTHER_STRUCTURES.filter(f => isStructure(f.code)).map(f => { const v = structureView(f.code as StructureCode, selectedCountry); return <article key={f.code} className="c5-card"><span className="c5-badge">{f.code === 'BUREAU_REP' ? L('Bureau') : f.code}</span><h3>{L(f.name)}</h3><p>{L(f.who)}</p><p>{L(v?.legalBasis ?? f.law)}</p><p className="c5-note">{L(v?.status === 'CONFIRMED' ? 'Parcours publié par le guichet' : 'À confirmer avec le guichet')}</p><div className="c5-card-foot"><a className="c5-btn secondary small" href={formHref(f.code)}>{w.createShort}</a></div></article>; })}</div></>}
      {ivorian && <><h2 className="c5-section-title">{w.nonprofit}</h2>
        <div className="c5-cards">{OTHER_STRUCTURES.filter(f => !isStructure(f.code)).map(f => <article key={f.code} className="c5-card"><span className="c5-badge">{f.code}</span><h3>{f.name}</h3><p>{f.who}</p><p>{f.law}</p><div className="c5-card-foot"><a className="c5-btn secondary small" href={`${loginHref(selectedCountry, 'signup').split('#')[0]}&structure=${f.code}#acces`}>{w.createShort}</a></div></article>)}</div></>}
    </>}
  </C5Shell>;
}

/** Entreprise individuelle en zone OHADA (AUDCG, immatriculation d’une personne physique) : ni statuts ni capital ; le guichet national reste celui du pays. */
function soleTraderSteps(code: string): string[] {
  const desk = FORMALITIES[code]?.desk;
  return [L('Pièce d’identité et justificatif du siège'), desk ? `${L('Dépôt de la demande d’immatriculation')} · ${desk}` : L('Dépôt de la demande d’immatriculation'), L('Immatriculation au RCCM en nom propre'), L('Formalités fiscales et sociales du guichet')];
}
