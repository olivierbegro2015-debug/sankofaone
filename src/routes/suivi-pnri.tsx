import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import '@/one/informalPathTerms';
import { useLangRefresh } from '@/one/useUiLang';
import { isPnriCountry } from '@/one/pnriCi';
import { useManagementSave } from '@/one/useManagementSave';
import { PNRI_QUIZ, PNRI_TRACKS, loanFollowup, missingContributionMonths, quizScore, roundLocation, type PnriTrack } from '@/one/managementTools';

export const Route = createFileRoute('/suivi-pnri')({
  head: () => ({ meta: [
    { title: 'Mon suivi PNRI · SANKOFA ONE' },
    { name: 'description', content: 'Suivi CMU et CNPS, remboursement après un financement, évaluation et parcours ciblés, en Côte d’Ivoire.' },
    { property: 'og:title', content: 'Mon suivi PNRI · SANKOFA ONE' },
    { property: 'og:description', content: 'Suivi social, remboursement et formation pour les entrepreneurs de Côte d’Ivoire.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: Suivi,
});

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
const n0 = (v: string) => Math.max(0, Number(v.replace(/[\s\u00a0]/g, '')) || 0);
type Meta = Record<string, string | number | boolean | null>;

function Suivi() {
  useLangRefresh();
  const country = usePublicCountry();
  const s = useManagementSave('pnri_followup');
  const m = s.meta as Meta; const set = (patch: Meta) => s.setMeta(current => ({ ...current, ...patch })); // functional: a late answer (position) must not erase edits made meanwhile
  const [geoMsg, setGeoMsg] = useState('');
  const [answers, setAnswers] = useState<(number | null)[]>(PNRI_QUIZ.map(() => null));
  if (!isPnriCountry(country)) return <PublicShell><div className="tutorial-page"><h1>{L('Parcours réservé à la Côte d’Ivoire')}</h1></div></PublicShell>;
  const rawTrack = m['track']; const track = typeof rawTrack === 'string' && Object.hasOwn(PNRI_TRACKS, rawTrack) ? rawTrack as PnriTrack : null;
  const paid = String(m['paidMonths'] ?? '').split(/[\s,;]+/).filter(x => /^\d{4}-\d{2}$/.test(x));
  const missing = missingContributionMonths(String(m['contribStart'] ?? ''), paid);
  const loan = loanFollowup(String(m['loanFirst'] ?? ''), Number(m['loanMonthly']) || 0, Number(m['loanMonths']) || 0, Number(m['loanPaid']) || 0);
  const quiz = quizScore(answers);
  const lastQuiz = typeof m['quizDate'] === 'string' ? { date: m['quizDate'], good: Number(m['quizGood']), total: Number(m['quizTotal']) } : null;
  const input = (key: string, label: string, type: 'text' | 'month' | 'date' | 'number' = 'text') => <label style={{ display: 'block' }}>{L(label)}<input type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'numeric' : undefined} value={String(m[key] ?? '')} onChange={e => set({ [key]: type === 'number' ? n0(e.target.value) : e.target.value.slice(0, 300) })} /></label>;
  const status = (key: string, label: string) => <label style={{ display: 'block' }}>{L(label)}<select value={String(m[key] ?? 'NO')} onChange={e => set({ [key]: e.target.value })}><option value="NO">{L('Pas encore')}</option><option value="ASKED">{L('Demande faite')}</option><option value="YES">{L('Fait, j’ai le justificatif')}</option></select></label>;
  return <PublicShell><div className="tutorial-page">
    <h1>{L('Mon suivi PNRI')}</h1>
    <p>{L('Garde ici ton suivi social, ton crédit et ta formation.')} <Link to="/transition">{L('Revenir à mon parcours')}</Link></p>

    <h2>{L('Mon parcours')}</h2>
    <div className="c5-actions" role="group" aria-label={L('Mon parcours')}>{(Object.keys(PNRI_TRACKS) as PnriTrack[]).map(k => <button key={k} type="button" className={`c5-btn small ${track === k ? '' : 'secondary'}`} aria-pressed={track === k} onClick={() => set({ track: k })}>{L(PNRI_TRACKS[k].label)}</button>)}</div>
    {track && <div className="c5-card" style={{ padding: 12 }} data-testid="track"><p>{L('Commence par les étapes')} {PNRI_TRACKS[track].first.map((n, i) => <span key={n}>{i ? ', ' : ''}<Link to="/outils-informel" search={{ etape: n }}>{n}</Link></span>)}.</p><ul>{PNRI_TRACKS[track].points.map(p => <li key={p}>{L(p)}</li>)}</ul></div>}

    <h2>{L('Où se trouve mon activité (facultatif)')}</h2>
    <p><small>{L('Seulement si tu le veux et pour une raison précise. La position est arrondie à environ 100 mètres.')}</small></p>
    {input('geoReason', 'Pourquoi partager ma position ? (ex. : être trouvé par mes clients)')}
    <button type="button" className="c5-btn small secondary" onClick={() => { const reason = String(m['geoReason'] ?? ''); if (!reason.trim()) { setGeoMsg(L('Indique d’abord pourquoi.')); return; }
      navigator.geolocation?.getCurrentPosition(p => { const r = roundLocation(p.coords.latitude, p.coords.longitude, reason); if (r) { set({ lat: r.lat, lng: r.lng }); setGeoMsg(L('Position ajoutée. Pense à enregistrer.')); } }, () => setGeoMsg(L('Position refusée ou indisponible.'))); }}>{L('Ajouter ma position')}</button>
    {typeof m['lat'] === 'number' && <p>{String(m['lat'])}, {String(m['lng'])} <button type="button" className="c5-btn small secondary" onClick={() => set({ lat: null, lng: null })}>{L('Retirer ma position')}</button></p>}
    {geoMsg && <p role="status"><small>{geoMsg}</small></p>}

    <h2>{L('Ma protection sociale')}</h2>
    {status('cmu', 'Enrôlement CMU')}
    {input('cmuPeople', 'Personnes enrôlées à la CMU (moi et ma famille)', 'number')}
    {status('cnps', 'Affiliation CNPS (salariés) ou RSTI (travailleur indépendant)')}
    {input('contribStart', 'Premier mois de cotisation', 'month')}
    {input('paidMonths', 'Mois payés, avec justificatif (ex. : 2026-01 2026-02)')}
    {String(m['contribStart'] ?? '') && <p role="status" data-testid="contrib-alert">{missing.length === 0 ? L('Aucun mois sans justificatif.') : <strong>{missing.length} {L('mois sans justificatif de paiement')} : {missing.slice(0, 6).join(', ')}{missing.length > 6 ? '…' : ''}</strong>}</p>}
    <p><small>{L('Ce suivi repose sur tes justificatifs. Seuls la CNAM et la CNPS confirment ta situation.')}</small></p>

    <h2>{L('Être accompagné et garanti')}</h2>
    <ul>
      <li>{L('GUDE-PME : guichet d’accompagnement des PME en Côte d’Ivoire, pour être orienté et suivi.')} <Link to="/guichet-numerique">{L('Voir le guichet numérique')}</Link></li>
      <li>{L('SGPME : société de garantie des PME. Une garantie peut aider ta banque à accepter un crédit, selon ses conditions ; elle n’est jamais automatique.')}</li>
    </ul>

    <h2>{L('Après mon financement')}</h2>
    {input('loanFirst', 'Date de la première échéance', 'date')}
    {input('loanMonthly', 'Mensualité (FCFA)', 'number')}
    {input('loanMonths', 'Nombre de mensualités', 'number')}
    {input('loanPaid', 'Mensualités déjà payées', 'number')}
    {Number(m['loanMonths']) > 0 && <p role="status" data-testid="loan-status">{loan.due} {L('échéances passées')} · {loan.paid} {L('payées')} · {loan.left} {L('restantes')}{loan.late > 0 && <strong> · {loan.late} {L('en retard')} ({fmt(loan.lateAmount ?? 0)} FCFA) — {L('parle vite à ta banque ou ta microfinance')}</strong>}</p>}

    <h2>{L('Ce que j’ai appris')}</h2>
    <ol>{PNRI_QUIZ.map((q, i) => <li key={i}><fieldset><legend>{L(q.q)}</legend>{q.options.map((o, j) => <label key={j} style={{ display: 'block' }}><input type="radio" name={`q${i}`} checked={answers[i] === j} onChange={() => setAnswers(answers.map((a, k) => k === i ? j : a))} /> {L(o)}</label>)}</fieldset></li>)}</ol>
    <button type="button" className="c5-btn small" disabled={answers.some(a => a === null)} onClick={() => set({ quizDate: new Date().toISOString().slice(0, 10), quizGood: quiz.good, quizTotal: quiz.total })}>{L('Voir mon résultat')}</button>
    {lastQuiz && <div className="c5-card" style={{ padding: 12 }} data-testid="quiz-result"><p>{lastQuiz.good} / {lastQuiz.total} {L('bonnes réponses')} ({lastQuiz.date})</p>
      {lastQuiz.good / lastQuiz.total >= 0.7 ? <><h3>{L('Attestation interne de suivi')}</h3><p>{L('SANKOFA ONE atteste que tu as suivi le module « Gérer mon activité » du parcours PNRI et réussi son évaluation.')}</p><p><small>{L('Attestation interne de SANKOFA ONE : ce n’est ni un diplôme ni un certificat officiel.')}</small></p><button type="button" className="c5-btn small secondary" onClick={() => window.print()}>{L('Imprimer')}</button></>
        : <p>{L('Il faut 4 bonnes réponses sur 5 pour l’attestation. Relis les étapes 6 et 7 puis réessaie.')}</p>}</div>}

    <p style={{ marginTop: 24 }}><button type="button" className="c5-btn" onClick={() => void s.persist(s.items, s.meta)}>{L('Enregistrer mon suivi')}</button></p>
    {s.msg && <p role="status">{s.msg}</p>}
  </div></PublicShell>;
}
