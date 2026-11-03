import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, RotateCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import logo from '@/assets/sankofa-one-logo.jpg.asset.json';
import { DjeliChat } from '@/one/Djeli';
import { startPayment } from '@/one/payments.functions';
import { QUESTIONS, SUBSCRIPTIONS, LANGUAGES, simulate, quote, fcfa, type Answers } from '@/one/simulator';
import '@/one/simulator.css';

export const Route = createFileRoute('/simulateur')({
  head: () => ({
    meta: [
      { title: 'Simulateur juridique gratuit — Sankofa One' },
      { name: 'description', content: 'Quelle forme juridique pour votre projet ? 6 questions, résultat immédiat, frais CEPICI et honoraires Sankofa, assistante IA en langues de l’UEMOA.' },
      { property: 'og:title', content: 'Simulateur juridique gratuit — Sankofa One' },
      { property: 'og:description', content: 'EI, SARL ou SAS ? Diagnostic gratuit en 6 questions et assistante IA multilingue.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Simulator,
});

function Simulator() {
  const [answers, setAnswers] = useState<Answers>({});
  const [rent, setRent] = useState(0);
  const step = QUESTIONS.findIndex(q => !answers[q.id]);
  const done = step === -1 || (answers.stage === 'EXISTING') || (answers.purpose === 'NONPROFIT');
  const result = done ? simulate(answers) : null;
  const q = QUESTIONS[step];
  const form = result?.recommended ?? '';
  const isForm = ['EI', 'SARL', 'SARLU', 'SAS', 'SASU'].includes(form);
  const est = isForm ? quote(form, { monthlyRent: rent }) : null;
  return <div className="sim">
    <header className="sim-top"><img src={logo.url} alt="Sankofa One by Legalis Africa" /><nav className="sim-auth"><a href="/?mode=signup">Créer mon compte</a><a href="/?mode=otp">Connexion par code e-mail</a><span title="Disponible dès l’activation du service SMS">Code SMS · bientôt</span><a href="/?mode=signin">Se connecter</a></nav></header>
    <section className="sim-pitch"><b>Sankofa One</b>, le guichet numérique de l’entrepreneur africain — de la formalisation à la croissance.</section>
    <main className="sim-main">
      <div style={{ display: 'grid', gap: '1.5rem', minWidth: 0 }}>
        <section className="sim-card" aria-live="polite">
          {!done && q ? <>
            <span className="sim-badge">Diagnostic gratuit · sans inscription</span>
            <h1>Quelle forme juridique pour votre projet ?</h1>
            <p className="sim-note">Étape {step + 1}/{QUESTIONS.length}</p>
            <div className="sim-progress"><span style={{ width: `${(step / QUESTIONS.length) * 100}%` }} /></div>
            <h2>{q.q}</h2>
            <div className="sim-options">{q.a.map(([code, label]) => <button key={code} onClick={() => setAnswers(a => ({ ...a, [q.id]: code }))}>{label}</button>)}</div>
            {step > 0 && <Button variant="ghost" className="mt-3" onClick={() => { const prev = QUESTIONS[step - 1]!.id; setAnswers(a => { const n = { ...a }; delete n[prev]; return n; }); }}><ArrowLeft />Retour</Button>}
          </> : result && <div className="sim-result">
            <span className="sim-badge">Pré-diagnostic non opposable · {result.rulesetVersion}</span>
            <p>Piste recommandée</p><strong>{result.recommended}</strong>
            {result.alternative && <p>Alternative : <b>{result.alternative}</b></p>}
            <ul>{result.reasons.map(r => <li key={r}>{r}</li>)}</ul>
            {result.requiresHumanReview && <p className="sim-note">Un juriste Legalis Africa vérifiera votre cas avant toute démarche.</p>}
            {est && <><h2>Estimation des frais</h2>
              <div className="sim-lease">
                <label htmlFor="sim-rent">Loyer mensuel du local</label>
                <input id="sim-rent" type="number" min={0} step={1000} value={rent || ''} placeholder="Ex. 100 000" onChange={e => setRent(Math.max(0, Number(e.target.value) || 0))} />
                <p className="sim-lease-help"><b>Le bail est obligatoire.</b> Il crée deux frais :<br />
                  1. Enregistrement : 2,5 % des loyers d’un an — {fcfa(rent)} × 12 = <b>{fcfa(rent * 12)}</b>, soit <b>{fcfa(Math.round(rent * 12 * 0.025))}</b>.<br />
                  2. Timbres : 8 000 FCFA fixes, quel que soit le loyer.</p>
              </div>
              <table className="sim-table"><tbody>{est.lines.map(l => <tr key={l.label}><td>{l.label}</td><td>{fcfa(l.amount)}</td></tr>)}<tr className="total"><td>Total indicatif</td><td>{fcfa(est.total)}</td></tr></tbody></table>
            </>}
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><Button asChild><a href="/?mode=signup#acces">Sauvegarder et poursuivre</a></Button><Button variant="outline" onClick={() => setAnswers({})}><RotateCcw />Recommencer</Button></div>
          </div>}
        </section>
        <section className="sim-card"><h2>Abonnements</h2><div className="sim-plans">{SUBSCRIPTIONS.map(s => <div key={s.code}><span>{s.label}</span><b>{s.monthly ? `${fcfa(s.monthly)}/mois` : 'Sur devis'}</b>{s.code !== 'GE' && <PayButton product={s.code as 'TPE' | 'PME'} label="S’abonner" />}</div>)}</div><p className="sim-note"><b>Honoraires de formalisation sur Sankofa One : 20 000 FCFA</b>, hors frais réglementaires CEPICI.</p></section>
      </div>
      <DjeliChat />
    </main>
  </div>;
}

function PayButton({ product, label }: { product: 'FORMALISATION' | 'TPE' | 'PME'; label: string }) {
  const pay = useServerFn(startPayment);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return <div style={{ marginTop: '.5rem' }}><Button size="sm" variant="outline" disabled={busy} onClick={async () => {
    setBusy(true); setMsg('');
    try { const r = await pay({ data: { product } }); if (r.ok) window.location.href = r.url; else setMsg(r.message); }
    catch { setMsg('Connectez-vous à votre espace pour payer (Orange, MTN, Moov, Wave ou carte).'); }
    finally { setBusy(false); }
  }}>{label}</Button>{msg && <p className="sim-note" role="status">{msg}</p>}</div>;
}
