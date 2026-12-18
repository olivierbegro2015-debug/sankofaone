import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, Banknote, Bus, CheckCircle2, HardHat, Hammer, Laptop, MessageCircle, MoreHorizontal, Scissors, ShieldCheck, Sprout, Store, TrendingUp, UtensilsCrossed, Volume2, type LucideIcon } from 'lucide-react';
import { SelfCensusCard } from '@/one/SelfCensusCard';
import { PublicShell, usePublicCountry, useSignedIn } from '@/one/v5/PublicShell';
import { L, appLocale } from '@/one/appI18n';
import '@/one/informalPathTerms';
import { useLangRefresh } from '@/one/useUiLang';
import { isPnriCountry } from '@/one/pnriCi';
import { FREE_SERVICES, PATH_STEPS, SOLUTIONS, TRADES, askedQuestions, cleanAnswers, diagnosisDone, firstUnanswered, nextAction, orientPath, sankofaFee, type PathAnswers, type QuestionKey, type Solution } from '@/one/informalPath';

export const Route = createFileRoute('/transition')({
  head: () => ({ meta: [
    { title: 'Mon activité, mon avenir · SANKOFA ONE Côte d’Ivoire' },
    { name: 'description', content: 'Officialise ton activité en 7 étapes simples : une question à la fois, gratuit pour commencer, à ton rythme.' },
    { property: 'og:title', content: 'Mon activité, mon avenir · SANKOFA ONE Côte d’Ivoire' },
    { property: 'og:description', content: 'Sept étapes simples pour officialiser ton activité en Côte d’Ivoire, une question à la fois.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  validateSearch: (search: Record<string, unknown>): { etape?: number } => { const n = Number(search['etape']); return Number.isFinite(n) && n >= 1 && n <= PATH_STEPS.length ? { etape: Math.floor(n) } : {}; },
  component: Transition,
});

// Only choice ids are kept on the device (no name, no identity), so a visitor can come back days later.
const KEY = 'sankofa.path.v1';
type Draft = PathAnswers & { pick?: Solution };
const readDraft = (): Draft => { try { const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>; const pick = r['pick']; return { ...cleanAnswers(r), ...(typeof pick === 'string' && pick in SOLUTIONS ? { pick: pick as Solution } : {}) }; } catch { return {}; } };

const ICONS: Record<string, LucideIcon> = { COMMERCE: Store, FOOD: UtensilsCrossed, BEAUTY: Scissors, TRANSPORT: Bus, CRAFT: Hammer, AGRI: Sprout, BUILDING: HardHat, DIGITAL: Laptop, OTHER: MoreHorizontal };
const GAINS: [LucideIcon, string][] = [[BadgeCheck, 'Être reconnu'], [ShieldCheck, 'Être protégé'], [Banknote, 'Accéder aux financements'], [TrendingUp, 'Développer mon activité']];
const INTRO = 'Ton activité mérite de grandir. Que tu vendes, fabriques, cultives ou proposes des services, nous t’aidons à officialiser ton activité. Tu réponds à une question à la fois. C’est gratuit pour commencer, à ton rythme.';
const TRACK = ['Dossier préparé', 'Dossier vérifié par l’équipe', 'Dossier déposé', 'Décision de l’administration', 'Documents officiels disponibles'] as const;
const AFTER: [string, string, string][] = [
  ['Créer', 'Recensement, déclaration, immatriculation', '/transition'],
  ['Gérer', 'Recettes, dépenses, ventes', '/outils-informel?etape=6'],
  ['Sécuriser', 'CMU, CNPS, contrats', '/outils-informel?etape=5'],
  ['Développer', 'Financement, formation, clients', '/outils-informel?etape=8'],
];

function Transition() {
  useLangRefresh();
  const { etape } = Route.useSearch();
  const navigate = Route.useNavigate();
  const country = usePublicCountry();
  const signedIn = useSignedIn();
  const [a, setA] = useState<Draft>({});
  const [ready, setReady] = useState(false);
  const [qi, setQi] = useState(0);
  const [others, setOthers] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  useEffect(() => { const d = readDraft(); setA(d); const i = firstUnanswered(d); setQi(i < 0 ? 0 : i); setReady(true); setCanSpeak('speechSynthesis' in window); return () => { try { window.speechSynthesis?.cancel(); } catch { /* unsupported */ } }; }, []);
  const [unsaved, setUnsaved] = useState(false);
  // Answers are kept on this device only; when the phone refuses (private browsing), the visitor is told.
  const save = (next: Draft) => { setA(next); try { localStorage.setItem(KEY, JSON.stringify(next)); setUnsaved(false); } catch { setUnsaved(true); } };
  const restart = () => { if (!window.confirm(L('Effacer tes réponses et recommencer ?'))) return; try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } setA({}); setQi(0); void navigate({ search: {}, replace: true }); };
  const keepNote = <p className="path-free" role="status">{unsaved ? L('Ce téléphone ne garde pas tes réponses : termine ton parcours sans fermer la page.') : L('Tes réponses restent sur ce téléphone seulement.')}{(a.trade || unsaved) && <> <button type="button" className="one-r-link" onClick={restart}>{L('Effacer mes réponses')}</button></>}</p>;
  if (!isPnriCountry(country)) return <PublicShell><div className="tutorial-page"><h1>{L('Parcours réservé à la Côte d’Ivoire')}</h1><p><Link to="/simulateur">{L('Faire mon diagnostic')}</Link></p></div></PublicShell>;

  const done = diagnosisDone(a);
  // A step is reachable only when the ones before it are answered; otherwise the visitor resumes where they stopped.
  const wanted = etape ?? 0;
  const cur = !ready ? wanted : wanted >= 3 && !done ? (a.trade ? 2 : 1) : wanted === 2 && !a.trade ? 1 : wanted;
  const go = (n: number) => { void navigate({ search: n ? { etape: n } : {}, replace: n !== 1 || cur !== 0 }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const speak = () => { try { const u = new SpeechSynthesisUtterance(L(INTRO)); u.lang = appLocale(); window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { /* unsupported */ } };
  const o = done ? orientPath(a) : null;
  const chosen: Solution | null = o ? (a.pick && (a.pick === o.solution || o.alternatives.includes(a.pick)) ? a.pick : o.solution) : null;
  const questions = askedQuestions(a);
  const q = questions[Math.min(qi, questions.length - 1)];
  const answer = (key: QuestionKey, id: string) => {
    const next: Draft = { ...a, [key]: id }; delete next.pick;
    const list = askedQuestions(next); for (const k of Object.keys(next) as (keyof Draft)[]) if (k !== 'trade' && k !== 'sub' && !list.some(x => x.key === k)) delete next[k];
    save(next);
    const at = list.findIndex(x => x.key === key);
    if (at + 1 < list.length) setQi(at + 1); else go(3);
  };
  const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
  const act = chosen ? nextAction(chosen) : null;
  const fee = chosen ? sankofaFee(chosen) : null;
  const help = <p className="path-help"><a href="/djeli?country=CI"><MessageCircle size={16} aria-hidden /> {L('Parler à Djeli')}</a><Link to="/whatsapp">{L('Faire le parcours sur WhatsApp')}</Link><Link to="/guichet-numerique">{L('Me faire aider au guichet')}</Link></p>;

  if (cur === 0) return <PublicShell><div className="tutorial-page pnri path">
    <section className="path-entry">
      <p className="pnri-count">{L('Mon activité, mon avenir')}</p>
      <h1>{L('Ton activité mérite de grandir.')}</h1>
      <p className="pnri-lead">{L('Que tu vendes, fabriques, cultives ou proposes des services, nous t’aidons à officialiser ton activité.')}</p>
      <ul className="path-gains">{GAINS.map(([Icon, t]) => <li key={t}><Icon size={22} aria-hidden /><span>{L(t)}</span></li>)}</ul>
      <button type="button" className="c5-btn path-main" onClick={() => go(done ? 3 : a.trade ? 2 : 1)}>{L(a.trade ? 'Je reprends mon parcours' : 'Je veux officialiser mon activité')} <ArrowRight size={18} aria-hidden /></button>
      {canSpeak && <button type="button" className="c5-btn secondary path-main" onClick={speak}><Volume2 size={18} aria-hidden /> {L('Écouter les explications')}</button>}
      <p className="path-free">{L('Commence gratuitement, à ton rythme.')}</p>
      {(a.trade || unsaved) && keepNote}
    </section>
    {help}
  </div></PublicShell>;

  return <PublicShell><div className="tutorial-page pnri path">
    <p className="pnri-count">{L('Étape')} {cur} {L('sur')} {PATH_STEPS.length} · {L(PATH_STEPS[cur - 1]?.[0] ?? '')}</p>
    {unsaved && keepNote}
    <div className="pnri-progress" role="progressbar" aria-valuemin={1} aria-valuemax={PATH_STEPS.length} aria-valuenow={cur} aria-label={L('Mon avancement')}><span style={{ width: `${(cur / PATH_STEPS.length) * 100}%` }} /></div>
    <section className="pnri-step path-step" aria-labelledby="path-title">
      {cur === 1 && <>
        <h1 id="path-title">{L('Quelle activité exerces-tu ?')}</h1>
        <div className="path-cards" role="radiogroup" aria-labelledby="path-title">{TRADES.map(t => { const Icon = ICONS[t.id] ?? MoreHorizontal; return <button key={t.id} type="button" role="radio" aria-checked={a.trade === t.id} className="path-card" onClick={() => { const next: Draft = { ...a, trade: t.id }; delete next.sub; save(next); if (!t.subs.length) go(2); }}><Icon size={26} aria-hidden /><span>{L(t.label)}</span></button>; })}</div>
        {(() => { const t = TRADES.find(x => x.id === a.trade); return t && t.subs.length > 0 && <>
          <h2 id="path-sub">{L('Plus précisément ?')}</h2>
          <div className="path-choices" role="radiogroup" aria-labelledby="path-sub">{t.subs.map(s => <button key={s} type="button" role="radio" aria-checked={a.sub === s} className="path-choice" onClick={() => { save({ ...a, sub: s }); go(2); }}>{L(s)}</button>)}
            <button type="button" className="path-choice" onClick={() => go(2)}>{L('Autre')}</button></div>
        </>; })()}
        <p><a className="c5-link-inline" href="/djeli?country=CI">{L('Je préfère expliquer mon métier à l’oral')}</a></p>
      </>}
      {cur === 2 && q && <>
        <p className="path-qcount">{L('Question')} {Math.min(qi, questions.length - 1) + 1} / {questions.length}</p>
        <h1 id="path-title">{L(q.text)}</h1>
        <div className="path-choices big" role="radiogroup" aria-labelledby="path-title">{q.choices.map(c => <button key={c.id} type="button" role="radio" aria-checked={a[q.key] === c.id} className="path-choice" onClick={() => answer(q.key, c.id)}>{L(c.label)}</button>)}</div>
        <p className="path-free">{L('Une réponse à peu près juste suffit. Tes réponses restent sur ton téléphone.')}</p>
      </>}
      {cur === 3 && o && chosen && <>
        <h1 id="path-title">{L('Nous avons trouvé une solution pour toi.')}</h1>
        <div className="path-solution" data-testid="path-solution">
          <p className="path-qcount">{L(chosen === o.solution ? 'Solution proposée selon tes réponses' : 'Solution que tu as choisie')}</p>
          <h2>{L(SOLUTIONS[chosen].title)}</h2>
          <ul className="pnri-benefits">{SOLUTIONS[chosen].points.map(p => <li key={p}><CheckCircle2 size={20} aria-hidden /><span>{L(p)}</span></li>)}</ul>
          <p className="path-free">{L(chosen === 'ENTREPRENANT' ? 'Sous réserve de vérification de ton éligibilité par la plateforme officielle.' : 'C’est une proposition : rien n’est enregistré auprès de l’administration à cette étape.')}</p>
          {o.regulated && <p>{L('Ton métier demande souvent un agrément : vérifie-le auprès de l’autorité compétente avant de créer.')}</p>}
          {o.checkRegistration && <p>{L('Tu ne sais pas si ton activité est enregistrée : on le vérifie avec toi au début du dossier.')}</p>}
        </div>
        <button type="button" className="c5-btn path-main" onClick={() => go(chosen === 'SOCIAL' ? 5 : 4)}>{L('Continuer avec cette solution')} <ArrowRight size={18} aria-hidden /></button>
        {o.alternatives.length > 0 && <button type="button" className="c5-btn secondary path-main" aria-expanded={others} onClick={() => setOthers(!others)}>{L('Voir les autres possibilités')}</button>}
        {others && <div className="path-choices big">{[o.solution, ...o.alternatives].filter(s => s !== chosen).map(s => <button key={s} type="button" className="path-choice" onClick={() => { save({ ...a, pick: s }); setOthers(false); }}><strong>{L(SOLUTIONS[s].title)}</strong><small>{L(SOLUTIONS[s].points[0] ?? '')}</small></button>)}</div>}
      </>}
      {cur === 4 && <>
        <h1 id="path-title">{L('Qui es-tu ?')}</h1>
        {signedIn ? <p className="path-ok"><CheckCircle2 size={20} aria-hidden /> {L('Tu es connecté. Ton parcours est rattaché à ton compte.')}</p> : <>
          <p className="pnri-lead">{L('Crée ton compte pour garder ton dossier et recevoir tes documents.')}</p>
          <a className="c5-btn path-main" href={`/?mode=signup&next=${encodeURIComponent('/transition?etape=5')}#acces`}>{L('Je m’inscris')}</a>
          <a className="c5-btn secondary path-main" href={`/?mode=signin&next=${encodeURIComponent('/transition?etape=5')}#acces`}>{L('Je me connecte')}</a>
        </>}
        <ul className="pnri-benefits">
          <li><CheckCircle2 size={20} aria-hidden /><span>{L('Tu prends ta pièce d’identité en photo dans ton dossier.')}</span></li>
          <li><CheckCircle2 size={20} aria-hidden /><span>{L('Les informations sont lues pour toi. Tu les vérifies et tu les corriges avant qu’elles soient gardées.')}</span></li>
        </ul>
        <details className="path-details"><summary>{L('Je n’ai pas de pièce d’identité')}</summary>
          <p>{L('Tu peux quand même recenser ton activité : c’est gratuit et sans papiers. Pour créer une entreprise, une pièce d’identité sera demandée. Un agent du guichet peut t’aider.')}</p>
          <p><Link className="c5-link-inline" to="/guichet-numerique">{L('Me faire aider au guichet')}</Link></p>
        </details>
        <button type="button" className="c5-btn path-main" onClick={() => go(5)}>{L('Continuer')} <ArrowRight size={18} aria-hidden /></button>
      </>}
      {cur === 5 && chosen && act && <>
        <h1 id="path-title">{L('Mon dossier')}</h1>
        <p className="pnri-lead">{L(SOLUTIONS[chosen].title)}</p>
        {chosen === 'CENSUS' ? <SelfCensusCard /> : <>
          {SOLUTIONS[chosen].paid && <ul className="path-list">
            <li>{L('Ma pièce d’identité')}</li><li>{L('Mes informations personnelles')}</li><li>{L('Mon activité')}</li><li>{L('L’endroit où je travaille')}</li>
          </ul>}
          {SOLUTIONS[chosen].paid && <p className="path-free">{L('Les pièces exactes dépendent de la démarche. SANKOFA ONE prépare les documents avec tes réponses, puis l’équipe les vérifie avant tout dépôt.')}</p>}
          <a className="c5-btn path-main" href={act.href}>{L(act.label)} <ArrowRight size={18} aria-hidden /></a>
          {chosen !== 'SOCIAL' && chosen !== 'UPDATE' && <details className="path-details"><summary>{L('Je me recense aussi, gratuitement')}</summary><SelfCensusCard /></details>}
        </>}
        <button type="button" className="c5-btn secondary path-main" onClick={() => go(6)}>{L('Voir ce qui est gratuit et ce qui est payant')} <ArrowRight size={18} aria-hidden /></button>
      </>}
      {cur === 6 && chosen && <>
        <h1 id="path-title">{L('Ce que je paie')}</h1>
        <h2>{L('Gratuit')}</h2>
        <ul className="path-list">{FREE_SERVICES.map(s => <li key={s}>{L(s)}</li>)}</ul>
        <h2>{L('SANKOFA ONE')}</h2>
        <p data-testid="path-fee">{fee ? <>{L('Accompagnement pour créer ton entreprise')} : <strong>{fee.from ? `${L('à partir de')} ` : ''}{fcfa(fee.amount)}</strong></> : <strong>{L('Rien à payer à SANKOFA ONE pour cette démarche.')}</strong>}</p>
        {fee && <p className="path-free">{L('Le suivi après le dépôt est compris.')}</p>}
        <h2>{L('Administration')}</h2>
        <p>{L(fee ? 'Les frais de l’administration sont payés en plus. Ils ne sont pas des honoraires de SANKOFA ONE.' : 'Le recensement et la carte prévus par le programme national sont pris en charge par le programme, selon ses règles.')}</p>
        {fee && <p><a className="c5-link-inline" href="/simulateur?country=CI&intention=exerce">{L('Estimer gratuitement les frais de l’administration')}</a></p>}
        <p className="path-free">{L('Tu paies seulement quand tu valides ton dossier dans ton espace. Tu vois le total et à qui va chaque montant avant de payer, et tu reçois un reçu.')}</p>
        <p><Link className="c5-link-inline" to="/offres">{L('Voir les abonnements de gestion')}</Link></p>
        <button type="button" className="c5-btn path-main" onClick={() => go(7)}>{L('Continuer')} <ArrowRight size={18} aria-hidden /></button>
      </>}
      {cur === 7 && <>
        <h1 id="path-title">{L('Mon suivi')}</h1>
        <p className="pnri-lead">{L('Voici les étapes d’un dossier d’entreprise. Chaque étape s’affiche seulement quand elle a vraiment eu lieu.')}</p>
        <ol className="path-track">{TRACK.map(t => <li key={t}>{L(t)}</li>)}</ol>
        <p className="path-free">{L('Ton entreprise est immatriculée seulement quand l’administration a délivré le document officiel.')}</p>
        <a className="c5-btn path-main" href={signedIn ? '/?espace=1#create' : `/?mode=signin&next=${encodeURIComponent('/?espace=1#create')}#acces`}>{L('Ouvrir mon suivi')} <ArrowRight size={18} aria-hidden /></a>
        <Link className="c5-btn secondary path-main" to="/suivi-pnri">{L('Mon suivi CMU, CNPS, crédit et formation')}</Link>
        <h2>{L('Et après ?')}</h2>
        <div className="path-cards after">{AFTER.map(([t, d, href]) => <a key={t} className="path-card" href={href}><strong>{L(t)}</strong><small>{L(d)}</small></a>)}</div>
        <p className="path-free">{L('Dans ton espace, le passeport de ton entreprise réunit ce que tu as prouvé. C’est un document privé : ce n’est pas la carte professionnelle du programme national.')}</p>
      </>}
    </section>
    <div className="pnri-nav">
      <button type="button" className="c5-btn secondary" onClick={() => { if (cur === 2 && qi > 0) setQi(Math.min(qi, questions.length - 1) - 1); else go(cur - 1); }}><ArrowLeft size={16} aria-hidden /> {L('Retour')}</button>
      <span />
    </div>
    {help}
  </div></PublicShell>;
}
