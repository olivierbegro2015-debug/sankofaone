import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowLeft, Building2, MessageCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import logo from '@/assets/sankofa-one-logo.jpg.asset.json';
import { QUESTIONS, LEGAL_FORMS, simulate, quote, fcfa, type Answers } from '@/one/simulator';
import '@/one/simulator.css';

export const Route = createFileRoute('/simulateur')({
  head: () => ({
    meta: [
      { title: 'Simulateur juridique en 5 questions — Sankofa One' },
      { name: 'description', content: 'EI, SARL ou SAS ? 5 questions simples, résultat en moins de 60 secondes, sans inscription, puis créez votre entreprise avec Sankofa One.' },
      { property: 'og:title', content: 'Simulateur juridique en 5 questions — Sankofa One' },
      { property: 'og:description', content: 'Choisissez votre forme juridique en 5 questions et lancez la création de votre entreprise.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Simulator,
});

const CREATE_URL = '/?mode=signup#acces';

function Simulator() {
  const [answers, setAnswers] = useState<Answers>({});
  const [rent, setRent] = useState(0);
  const step = QUESTIONS.findIndex(q => !answers[q.id]);
  const done = step === -1;
  const result = done ? simulate(answers) : null;
  const q = QUESTIONS[step];
  const est = result ? quote(result.recommended, { monthlyRent: rent }) : null;
  return <div className="sim">
    <header className="sim-top"><Link to="/"><img src={logo.url} alt="Sankofa One by Legalis Africa" /></Link><nav className="sim-auth"><Link to="/djeli"><MessageCircle size={16} /> Djeli</Link><a href="/?mode=signin#acces">Se connecter</a><a href={CREATE_URL}>Créer mon compte</a></nav></header>
    <section className="sim-pitch"><b>Simulateur juridique</b> — 5 questions, moins de 60 secondes, sans inscription.</section>
    <main className="sim-main sim-solo">
      <section className="sim-card" aria-live="polite">
        {!done && q ? <>
          <span className="sim-badge">Question {step + 1}/{QUESTIONS.length}</span>
          <div className="sim-progress"><span style={{ width: `${(step / QUESTIONS.length) * 100}%` }} /></div>
          <h1>{q.q}</h1>
          <div className="sim-options">{q.a.map(([code, label]) => <button key={code} onClick={() => setAnswers(a => ({ ...a, [q.id]: code }))}>{label}</button>)}</div>
          {step > 0 && <Button variant="ghost" className="mt-3" onClick={() => { const prev = QUESTIONS[step - 1]!.id; setAnswers(a => { const n = { ...a }; delete n[prev]; return n; }); }}><ArrowLeft />Question précédente</Button>}
        </> : result && <div className="sim-result">
          <span className="sim-badge">Orientation non opposable · {result.rulesetVersion}</span>
          <p>Structure suggérée</p><strong>{result.recommended}</strong>
          {result.alternative && <p>Alternative : <b>{result.alternative}</b></p>}
          <ul>{result.reasons.map(r => <li key={r}>{r}</li>)}</ul>
          <h2>Démarches essentielles</h2>
          <ol>{result.steps.map(s => <li key={s}>{s}</li>)}</ol>
          {result.requiresHumanReview && <p className="sim-note">Un juriste Legalis Africa vérifiera votre cas avant toute démarche.</p>}
          {est && <><h2>Estimation des frais</h2>
            <div className="sim-lease">
              <label htmlFor="sim-rent">Loyer mensuel du local</label>
              <input id="sim-rent" type="number" min={0} step={1000} value={rent || ''} placeholder="Ex. 100 000" onChange={e => setRent(Math.max(0, Number(e.target.value) || 0))} />
              <p className="sim-lease-help"><b>Le bail est obligatoire.</b> Enregistrement : 2,5 % des loyers d’un an ({fcfa(rent)} × 12 = {fcfa(rent * 12)}), soit <b>{fcfa(Math.round(rent * 12 * 0.025))}</b>. Timbres : 8 000 FCFA fixes.</p>
            </div>
            <table className="sim-table"><tbody>{est.lines.map(l => <tr key={l.label}><td>{l.label}</td><td>{fcfa(l.amount)}</td></tr>)}<tr className="total"><td>Total indicatif</td><td>{fcfa(est.total)}</td></tr></tbody></table>
          </>}
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><Button asChild size="lg"><a href={CREATE_URL}><Building2 />Créer mon entreprise</a></Button><Button variant="outline" onClick={() => setAnswers({})}><RotateCcw />Recommencer</Button></div>
        </div>}
      </section>
      <section className="sim-card" aria-labelledby="forms-title">
        <h2 id="forms-title">Les formes juridiques en bref</h2>
        <div className="sim-forms">{LEGAL_FORMS.map(f => <article key={f.code} className={result?.recommended === f.code ? 'on' : ''}><b>{f.code}</b><h3>{f.name}</h3><p className="sim-note">{f.who}</p><p>✓ {f.pros}</p><p>⚠ {f.cons}</p></article>)}</div>
        <p className="sim-note">Orientation générale, non un avis juridique. Une activité réglementée demande une vérification complémentaire.</p>
        <Button asChild><a href={CREATE_URL}><Building2 />Créer mon entreprise</a></Button>
      </section>
    </main>
  </div>;
}
