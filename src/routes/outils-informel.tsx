import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode, useRef } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
import { useServerFn } from '@tanstack/react-start';
import { loadTransition, saveTransition } from '@/one/pnriSave.functions';
import { SelfCensusCard } from '@/one/SelfCensusCard';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import '@/one/informalPathTerms';
import { useLangRefresh } from '@/one/useUiLang';
import { ITF_WEIGHTS, PNRI_STEPS, computeItf, dailySurplus, unitMargin, splitPersonal, creditPosition, cashForecast, stockStatus, isPnriCountry, maxLoan, monthlyPayment, RSTI_CATEGORIES, RSTI_SOURCE, CMU_SOURCE, cmuMonthly, rstiContribution, type ItfPart, type RstiCategory } from '@/one/pnriCi';

export const Route = createFileRoute('/outils-informel')({
  head: () => ({ meta: [
    { title: 'Mes outils pour passer au formel · SANKOFA ONE Côte d’Ivoire' },
    { name: 'description', content: 'Parcours en 9 étapes et indice de transition vers la formalité pour les entrepreneurs de Côte d’Ivoire.' },
    { property: 'og:title', content: 'Transition vers le formel · SANKOFA ONE Côte d’Ivoire' },
    { property: 'og:description', content: 'Neuf étapes pour préparer la transition de ton activité en Côte d’Ivoire, avec des indicateurs internes.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  validateSearch: (search: Record<string, unknown>): { etape?: number } => { const n = Number(search['etape']); return Number.isFinite(n) && n >= 1 ? { etape: Math.floor(n) } : {}; },
  component: Transition,
});

const LABELS: Record<ItfPart, string> = {
  identification: 'Identification', formalisation: 'Formalisation administrative', gestion: 'Gestion et comptabilité',
  fiscal: 'Conformité fiscale', social: 'Protection sociale', formation: 'Formation', financement: 'Préparation financière',
};

const BENEFITS = [
  ['Présenter un dossier de crédit plus complet', 'Les banques et microfinances demandent souvent des papiers officiels. Elles décident seules d’accorder ou non un crédit.'],
  ['Pouvoir s’affilier à la CNPS et à la CMU', 'Une activité déclarée permet de demander l’affiliation. Les droits dépendent des cotisations payées et des règles de chaque organisme.'],
  ['Répondre à plus de clients', 'Certaines entreprises et administrations exigent un RCCM et des factures en règle. Être en règle ne garantit pas d’obtenir un marché.'],
  ['Prouver que mon entreprise existe', 'Le RCCM est une preuve officielle de ton activité. Pour protéger un nom ou une marque, un dépôt séparé reste nécessaire.'],
  ['Être plus facilement accompagné', 'Certains programmes d’appui et formations sont réservés aux entreprises en règle, selon leurs propres conditions.'],
] as const;

function Transition() {
  useLangRefresh();
  const { etape = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const country = usePublicCountry();
  const [p, setP] = useState<Record<ItfPart, number>>({ identification: 0, formalisation: 0, gestion: 0, fiscal: 0, social: 0, formation: 0, financement: 0 });
  const [day, setDay] = useState({ inn: 0, out: 0 });
  const [loan, setLoan] = useState({ amount: 0, rate: 0, months: 12, surplus: 0 });
  const [rsti, setRsti] = useState<{ cat: RstiCategory; income: number; persons: number }>({ cat: 'commercant', income: 0, persons: 1 });
  const rc = rstiContribution(rsti.cat, rsti.income);
  const [mg, setMg] = useState({ buy: 0, other: 0, qty: 1, price: 0 });
  const um = unitMargin(mg.buy, mg.other, mg.qty, mg.price);
  const [sp, setSp] = useState({ inn: 0, pro: 0, home: 0 });
  const spr = splitPersonal(sp.inn, sp.pro, sp.home);
  const [cr, setCr] = useState({ cash: 0, owed: 0, owe: 0 });
  const crp = creditPosition(cr.cash, cr.owed, cr.owe);
  const [fc, setFc] = useState({ cash: 0, inn: 0, out: 0 });
  const fcr = cashForecast(fc.cash, fc.inn, fc.out);
  const [st, setSt] = useState({ qty: 0, perDay: 0, lead: 0 });
  const str = stockStatus(st.qty, st.perDay, st.lead);
  const load = useServerFn(loadTransition), save = useServerFn(saveTransition);
  const [saveMsg, setSaveMsg] = useState('');
  // 'loading' → 'read' (stored copy applied or none) or 'unread' (read failed): saving before a successful read would overwrite it.
  const stored = useRef<'loading' | 'read' | 'unread'>('loading');
  const applyStored = (r: Awaited<ReturnType<typeof load>>) => {
    stored.current = 'read';
    if (!r.data) return; const g = r.data.groups as Record<string, Record<string, number | string>>;
    setP(v => ({ ...v, ...r.data!.itf }));
    if (g['day']) setDay(v => ({ ...v, ...g['day'] })); if (g['loan']) setLoan(v => ({ ...v, ...g['loan'] }));
    if (g['rsti']) setRsti(v => ({ ...v, ...g['rsti'] } as typeof v)); if (g['mg']) setMg(v => ({ ...v, ...g['mg'] }));
    if (g['sp']) setSp(v => ({ ...v, ...g['sp'] })); if (g['cr']) setCr(v => ({ ...v, ...g['cr'] })); if (g['fc']) setFc(v => ({ ...v, ...g['fc'] })); if (g['st']) setSt(v => ({ ...v, ...g['st'] }));
    if (r.updatedAt) setSaveMsg(`${L('Mes calculs retrouvés du')} ${new Date(r.updatedAt).toLocaleDateString('fr-FR')}`);
  };
  useEffect(() => { let live = true; void load().then(r => { if (live) applyStored(r); }).catch(() => { if (live) stored.current = 'unread'; }); return () => { live = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const doSave = async () => {
    setSaveMsg('');
    if (stored.current === 'loading') { setSaveMsg(L('Chargement en cours, réessaie dans un instant.')); return; }
    if (stored.current === 'unread') {
      try { const r = await load(); const had = Boolean(r.data); applyStored(r); if (had) { setSaveMsg(L('Tes calculs enregistrés viennent d’être retrouvés. Vérifie-les, puis enregistre.')); return; } }
      catch { setSaveMsg(L('Connecte-toi pour enregistrer tes calculs.')); return; }
    }
    try { const r = await save({ data: { itf: p, groups: { day, loan, rsti, mg, sp, cr, fc, st } } }); setSaveMsg(r.ok ? L('Mes calculs sont enregistrés.') : L(r.message ?? 'Enregistrement impossible. Réessaie.')); }
    catch { setSaveMsg(L('Connecte-toi pour enregistrer tes calculs.')); }
  };
  if (!isPnriCountry(country)) return <PublicShell><div className="tutorial-page"><h1>{L('Parcours réservé à la Côte d’Ivoire')}</h1><p><Link to="/simulateur">{L('Faire mon diagnostic')}</Link></p></div></PublicShell>;
  const score = computeItf(p);
  const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const go = (n: number) => { void navigate({ search: { etape: n }, replace: true }); if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const steps: ReactNode[] = [
    <>
      <p className="pnri-lead">{L('Dis-nous ce que tu fais et regarde ce qu’il te reste chaque jour. Pas besoin de papiers.')}</p>
    <h2>{L('Mon activité aujourd’hui')}</h2>
    <label style={{ display: 'block' }}>{L('J’ai encaissé (FCFA)')}<input inputMode="numeric" value={day.inn || ''} onChange={e => setDay({ ...day, inn: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('J’ai dépensé (FCFA)')}<input inputMode="numeric" value={day.out || ''} onChange={e => setDay({ ...day, out: num(e.target.value) })} /></label>
    <p aria-live="polite">{L('Excédent de trésorerie du jour')} : <strong data-testid="day-surplus">{fcfa(dailySurplus(day.inn, day.out))}</strong></p>
    <p><small>{L('Ce chiffre n’est pas forcément ton bénéfice.')}</small></p>
    <SelfCensusCard />
    </>,
    <>
      <p className="pnri-lead">{L('Bouge les curseurs pour voir où tu en es. Tu avances à ton rythme.')}</p>
    <h2>{L('Où en es-tu ?')}</h2>
    <p aria-live="polite"><strong data-testid="itf-score">{String(score).replace('.', ',')} / 100</strong></p>
    {(Object.keys(ITF_WEIGHTS) as ItfPart[]).map(k => <label key={k} style={{ display: 'block', margin: '10px 0' }}>
      {L(LABELS[k])} ({ITF_WEIGHTS[k]} pts) : {Math.round(p[k] * 100)} %
      <input type="range" min={0} max={100} step={10} value={p[k] * 100} onChange={e => setP({ ...p, [k]: Number(e.target.value) / 100 })} style={{ width: '100%' }} />
    </label>)}
    <p><small>{L('Indice interne d’essai : ce n’est ni une preuve officielle, ni une note de crédit, ni un motif d’exclusion.')}</small></p>
      <p><Link className="c5-btn secondary" to="/simulateur" search={{ country: 'CI', intention: 'exerce' }}>{L('Faire mon diagnostic gratuit')}</Link></p>
    </>,
    <>
      <p className="pnri-lead">{L('Être en règle peut t’ouvrir des portes. Voici ce que ça change, sans promesse.')}</p>
      <ul className="pnri-benefits">{BENEFITS.map(([t, d]) => <li key={t}><CheckCircle2 size={20} aria-hidden /><span><strong>{L(t)}</strong><small>{L(d)}</small></span></li>)}</ul>
      <p><small>{L('Aucun de ces avantages n’est automatique : chaque banque, organisme, client ou programme décide selon ses propres conditions.')}</small></p>
    </>,
    <>
      <p className="pnri-lead">{L('Tu as vu les avantages. Maintenant, c’est toi qui choisis.')}</p>
      <div className="pnri-choice" role="group" aria-label={L('Mon choix')}>
        <Link className="pnri-choice-card yes" to="/transition">
          <strong>{L('Oui, je crée mon entreprise')}</strong>
          <small>{L('SANKOFA ONE prépare ton dossier avec toi. L’équipe le vérifie avant le dépôt.')}</small>
          <span>{L('Je commence')} <ArrowRight size={16} aria-hidden /></span>
        </Link>
        <Link className="pnri-choice-card no" to="/entreprenant">
          <strong>{L('Pas maintenant')}</strong>
          <small>{L('Je déclare gratuitement mon activité comme entreprenant sur e-Entreprenant. Je pourrai créer mon entreprise plus tard.')}</small>
          <span>{L('Aller vers e-Entreprenant')} <ArrowRight size={16} aria-hidden /></span>
        </Link>
      </div>
      <p><small>{L('Dans les deux cas, tu peux continuer le parcours pour mieux gérer ton argent. Ton entreprise est immatriculée seulement quand l’administration a délivré la preuve officielle.')}</small></p>
    </>,
    <>
      <p className="pnri-lead">{L('Calcule ce que coûte la protection de ta famille.')}</p>
    <h2>{L('Protéger ma famille : CNPS et CMU')}</h2>
    <label style={{ display: 'block' }}>{L('Mon métier')}<select value={rsti.cat} onChange={e => setRsti({ ...rsti, cat: e.target.value as RstiCategory })}>
      {(Object.keys(RSTI_CATEGORIES) as RstiCategory[]).map(k => <option key={k} value={k}>{L(RSTI_CATEGORIES[k][0])}</option>)}
    </select></label>
    <label style={{ display: 'block' }}>{L('Revenu que je déclare par mois (FCFA)')}<input inputMode="numeric" value={rsti.income || ''} onChange={e => setRsti({ ...rsti, income: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Personnes à couvrir par la CMU')}<input inputMode="numeric" value={rsti.persons} onChange={e => setRsti({ ...rsti, persons: Math.min(30, num(e.target.value)) })} /></label>
    <p aria-live="polite">{L('Revenu minimum de mon métier')} : {fcfa(rc.floor)}<br />
      {L('Cotisation CNPS (RSTI) par mois')} : <strong data-testid="rsti-total">{fcfa(rc.base)}</strong>
      {rc.complementary > 0 && <><br />{L('Retraite complémentaire')} : {fcfa(rc.complementary)}</>}<br />
      {L('CMU par mois')} : <strong>{fcfa(cmuMonthly(rsti.persons))}</strong></p>
    <p><small>{L('Estimation selon le')} {RSTI_SOURCE}. {L('La CNPS fixe le montant exact.')} <a href="https://www.cnps.ci/independant/" target="_blank" rel="noopener">cnps.ci</a></small></p>
    <p><small>{L('CMU')} : {CMU_SOURCE}. <a href="https://ipscnam.ci/" target="_blank" rel="noopener">ipscnam.ci</a></small></p>
    </>,
    <>
      <p className="pnri-lead">{L('Des calculs simples pour savoir où va ton argent.')}</p>
    <h2>{L('Combien je gagne sur chaque vente ?')}</h2>
    <label style={{ display: 'block' }}>{L('Prix d’achat du lot (FCFA)')}<input inputMode="numeric" value={mg.buy || ''} onChange={e => setMg({ ...mg, buy: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Autres frais du lot : transport, emballage (FCFA)')}<input inputMode="numeric" value={mg.other || ''} onChange={e => setMg({ ...mg, other: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Nombre de pièces du lot')}<input inputMode="numeric" value={mg.qty} onChange={e => setMg({ ...mg, qty: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Prix de vente d’une pièce (FCFA)')}<input inputMode="numeric" value={mg.price || ''} onChange={e => setMg({ ...mg, price: num(e.target.value) })} /></label>
    <p aria-live="polite">{L('Coût d’une pièce')} : {fcfa(um.unitCost)}<br />{L('Je gagne par pièce')} : <strong data-testid="unit-margin">{fcfa(um.margin)}</strong> ({String(um.ratePct).replace('.', ',')} %)</p>
    <h2>{L('L’argent de la maison et l’argent du commerce')}</h2>
    <label style={{ display: 'block' }}>{L('Encaissé ce mois (FCFA)')}<input inputMode="numeric" value={sp.inn || ''} onChange={e => setSp({ ...sp, inn: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Dépenses du commerce (FCFA)')}<input inputMode="numeric" value={sp.pro || ''} onChange={e => setSp({ ...sp, pro: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Argent pris pour la maison (FCFA)')}<input inputMode="numeric" value={sp.home || ''} onChange={e => setSp({ ...sp, home: num(e.target.value) })} /></label>
    <p aria-live="polite">{L('Reste dans le commerce')} : <strong data-testid="left-business">{(spr.leftInBusiness < 0 ? '−' : '') + fcfa(Math.abs(spr.leftInBusiness))}</strong>{spr.overdrawn && <><br />{L('La maison prend plus que ce que le commerce rapporte.')}</>}</p>
    <h2>{L('Ce qu’on me doit et ce que je dois')}</h2>
    <label style={{ display: 'block' }}>{L('Argent en caisse aujourd’hui (FCFA)')}<input inputMode="numeric" value={cr.cash || ''} onChange={e => setCr({ ...cr, cash: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Mes clients me doivent (FCFA)')}<input inputMode="numeric" value={cr.owed || ''} onChange={e => setCr({ ...cr, owed: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Je dois à mes fournisseurs (FCFA)')}<input inputMode="numeric" value={cr.owe || ''} onChange={e => setCr({ ...cr, owe: num(e.target.value) })} /></label>
    <p aria-live="polite">{L('Quand tout le monde aura payé')} : <strong data-testid="after-all">{(crp.afterAll < 0 ? '−' : '') + fcfa(Math.abs(crp.afterAll))}</strong>{crp.shortNow && <><br />{L('La caisse ne suffit pas pour payer tous les fournisseurs aujourd’hui.')}</>}</p>
    <h2>{L('Ma caisse dans les 3 prochains mois')}</h2>
    <label style={{ display: 'block' }}>{L('Caisse aujourd’hui (FCFA)')}<input inputMode="numeric" value={fc.cash || ''} onChange={e => setFc({ ...fc, cash: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Ce qui entre d’habitude par mois (FCFA)')}<input inputMode="numeric" value={fc.inn || ''} onChange={e => setFc({ ...fc, inn: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Ce qui sort d’habitude par mois (FCFA)')}<input inputMode="numeric" value={fc.out || ''} onChange={e => setFc({ ...fc, out: num(e.target.value) })} /></label>
    <p aria-live="polite" data-testid="forecast">{fcr.list.map((v, i) => <span key={i}>{L('Mois')} {i + 1} : {(v < 0 ? '−' : '') + fcfa(Math.abs(v))}<br /></span>)}{fcr.firstShortMonth && <strong>{L('Attention : la caisse manque au mois')} {fcr.firstShortMonth}.</strong>}</p>
    <h2>{L('Mon stock')}</h2>
    <label style={{ display: 'block' }}>{L('Pièces en stock')}<input inputMode="numeric" value={st.qty || ''} onChange={e => setSt({ ...st, qty: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Pièces vendues par jour')}<input inputMode="numeric" value={st.perDay || ''} onChange={e => setSt({ ...st, perDay: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Jours pour recevoir une commande')}<input inputMode="numeric" value={st.lead || ''} onChange={e => setSt({ ...st, lead: Math.min(365, num(e.target.value)) })} /></label>
    <p aria-live="polite" data-testid="stock">{str.daysLeft === null ? L('Indique tes ventes par jour.') : <>{L('Le stock tient environ')} <strong>{str.daysLeft} {L('jours')}</strong>. {L('Commande quand il reste')} {str.reorderAt} {L('pièces')}.{str.orderNow && <><br /><strong>{L('Commande maintenant pour ne pas manquer.')}</strong></>}</>}</p>
      <p><Link className="c5-btn secondary" to="/outils-gestion">{L('Plus d’outils de gestion')}</Link></p>
    </>,
    <>
      <p className="pnri-lead">{L('Apprends en posant tes questions, même à l’oral et dans ta langue.')}</p>
      <p><a className="c5-btn" href="/djeli"><MessageCircle size={16} aria-hidden /> {L('Parler à Djeli')}</a></p>
    </>,
    <>
      <p className="pnri-lead">{L('Vérifie qu’un crédit est supportable avant d’aller à la banque.')}</p>
    <h2>{L('Puis-je rembourser un crédit ?')}</h2>
    <label style={{ display: 'block' }}>{L('Ce qu’il me reste chaque mois (FCFA)')}<input inputMode="numeric" value={loan.surplus || ''} onChange={e => setLoan({ ...loan, surplus: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Montant voulu (FCFA)')}<input inputMode="numeric" value={loan.amount || ''} onChange={e => setLoan({ ...loan, amount: num(e.target.value) })} /></label>
    <label style={{ display: 'block' }}>{L('Taux annoncé par la banque (% par an)')}<input inputMode="decimal" value={loan.rate || ''} onChange={e => setLoan({ ...loan, rate: num(e.target.value.replace(',', '.')) })} /></label>
    <label style={{ display: 'block' }}>{L('Durée (mois)')}<input inputMode="numeric" value={loan.months} onChange={e => setLoan({ ...loan, months: Math.min(120, num(e.target.value)) })} /></label>
    <p aria-live="polite">{L('Mensualité')} : <strong data-testid="loan-payment">{fcfa(monthlyPayment(loan.amount, loan.rate, loan.months))}</strong><br />
      {L('Montant conseillé au maximum')} : <strong>{fcfa(maxLoan(loan.surplus, loan.rate, loan.months))}</strong></p>
    <p><small>{L('Calcul indicatif : un tiers de ce qu’il te reste chaque mois. La banque décide seule.')}</small></p>
    </>,
    <>
      <p className="pnri-lead">{L('Une fois en règle, tu gères tes factures, tes impôts et ton équipe dans SANKOFA ONE.')}</p>
      <p><Link className="c5-btn" to="/simulateur" search={{ country: 'CI', intention: 'enregistree' }}>{L('J’ai déjà mon entreprise')}</Link> <Link className="c5-btn secondary" to="/offres">{L('Voir les offres')}</Link></p>
    </>,
  ];
  const cur = Math.min(PNRI_STEPS.length - 1, Math.max(0, etape - 1));
  return <PublicShell><div className="tutorial-page pnri">
    <p><Link to="/transition">{L('Revenir à mon parcours')}</Link></p>
    <h1>{L('Mes outils pour passer au formel')}</h1>
    <p className="pnri-intro">{L('9 étapes simples pour découvrir les avantages d’être en règle et te formaliser à ton rythme.')}</p>
    <div className="pnri-progress" aria-hidden><span style={{ width: `${((cur + 1) / PNRI_STEPS.length) * 100}%` }} /></div>
    <nav className="pnri-chips" aria-label={L('Étapes')}>{PNRI_STEPS.map(([t], i) => <button type="button" key={t} aria-current={i === cur ? 'step' : undefined} className={i === cur ? 'on' : i < cur ? 'done' : ''} onClick={() => go(i + 1)} title={L(t)}>{i < cur ? <CheckCircle2 size={14} aria-hidden /> : i + 1}</button>)}</nav>
    <section className="pnri-step" aria-labelledby="pnri-step-title">
      <p className="pnri-count">{L('Étape')} {cur + 1} / {PNRI_STEPS.length}</p>
      <h2 id="pnri-step-title">{L(PNRI_STEPS[cur]?.[0] ?? "")}</h2>
      {steps[cur]}
    </section>
    <div className="pnri-nav">
      {cur > 0 ? <button type="button" className="c5-btn secondary" onClick={() => go(cur)}><ArrowLeft size={16} aria-hidden /> {L('Retour')}</button> : <span />}
      {cur < PNRI_STEPS.length - 1 && <button type="button" className="c5-btn" onClick={() => go(cur + 2)}>{L('Étape suivante')} <ArrowRight size={16} aria-hidden /></button>}
    </div>
    <p><Link to="/suivi-pnri">{L('Mon suivi PNRI : CMU, CNPS, crédit, formation et parcours femmes, jeunes, artisans')}</Link></p>
    <p className="pnri-save"><button type="button" className="c5-btn secondary" onClick={() => void doSave()}>{L('Enregistrer mes calculs')}</button> <span role="status" data-testid="save-msg">{saveMsg}</span></p>
  </div></PublicShell>;
}
