import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowLeft, Building2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import { QUESTIONS, LEGAL_FORMS, OTHER_STRUCTURES, simulate, quote, fcfa, DOMICILIATION_DURATIONS, EDFE_URL, type Answers } from '@/one/simulator';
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
  const [domMonths, setDomMonths] = useState(0);
  const step = QUESTIONS.findIndex(q => !answers[q.id]);
  const done = step === -1;
  const result = done ? simulate(answers) : null;
  const q = QUESTIONS[step];
  const est = result ? quote(result.recommended, { monthlyRent: rent, domiciliationMonths: domMonths }) : null;
  return <div className="sim">
    <header className="sim-top sim-top-light"><Link to="/"><img src={logoImage} alt="Sankofa One by Legalis Africa" width={1146} height={226} /></Link></header>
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
            <div className="sim-lease sim-option">
              <label htmlFor="sim-dom">Option : domiciliation d’entreprise (si vous n’avez pas de local)</label>
              <select id="sim-dom" value={domMonths} onChange={e => setDomMonths(Number(e.target.value))}>
                <option value={0}>Pas de domiciliation</option>
                {DOMICILIATION_DURATIONS.map(m => <option key={m} value={m}>{m} mois · {fcfa(25000 * m)}</option>)}
              </select>
              <p className="sim-lease-help">25 000 FCFA par mois, sur 3, 6 ou 12 mois au choix.</p>
            </div>
            <div className="sim-lease sim-option">
              <b>Option : Déclaration fiscale d’existence (DFE)</b>
              <p className="sim-lease-help">Facultative à la création ; vous pouvez la faire vous-même en ligne sur e-DFE.</p>
              <a className="sim-edfe" href={EDFE_URL} target="_blank" rel="noopener noreferrer">Aller sur e-DFE →</a>
            </div>
            <table className="sim-table"><tbody>{est.lines.map(l => <tr key={l.label}><td>{l.label}</td><td>{fcfa(l.amount)}</td></tr>)}<tr className="total"><td>Total indicatif</td><td>{fcfa(est.total)}</td></tr></tbody></table>
          </>}
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><Button asChild size="lg"><a href={CREATE_URL}><Building2 />Créer mon entreprise</a></Button><Button variant="outline" onClick={() => setAnswers({})}><RotateCcw />Recommencer</Button></div>
        </div>}
      </section>
      {result && <section className="sim-card" aria-labelledby="forms-title">
        <h2 id="forms-title">Les autres formes juridiques</h2>
        <div className="sim-forms">{LEGAL_FORMS.map(f => <article key={f.code} className={result?.recommended === f.code ? 'on' : ''}><b>{f.code}</b><h3>{f.name}</h3><p className="sim-note">{f.who}</p><p>✓ {f.pros}</p><p>⚠ {f.cons}</p></article>)}</div>
        <Button asChild><a href={CREATE_URL}><Building2 />Créer mon entreprise</a></Button>
      </section>}
      {result && <section className="sim-card" aria-labelledby="other-title">
        <h2 id="other-title">Coopératives, associations, ONG et fondations</h2>
        <div className="sim-forms">{OTHER_STRUCTURES.map(f => <article key={f.code}><b>{f.code}</b><h3>{f.name}</h3><p>{f.who}</p><p>{f.law}</p><Button asChild size="sm" variant="outline"><a href={`${CREATE_URL.split('#')[0]}&structure=${f.code}#acces`}>Créer</a></Button></article>)}</div>
      </section>}
    </main>
  <SiteFooter />
  </div>;
}
