import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, RotateCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import logo from '@/assets/sankofa-one-logo.jpg.asset.json';
import { askAssistant } from '@/one/assistant.functions';
import { startPayment } from '@/one/payments.functions';
import { QUESTIONS, SUBSCRIPTIONS, LANGUAGES, simulate, quote, fcfa, type Answers } from '@/one/simulator';
import '@/one/simulator.css';

export const Route = createFileRoute('/simulateur')({
  head: () => ({
    meta: [
      { title: 'Simulateur juridique gratuit — Sankofa One' },
      { name: 'description', content: 'Quelle forme juridique pour votre projet ? 7 questions, résultat immédiat, frais CEPICI et honoraires Sankofa, assistante IA en langues de l’UEMOA.' },
      { property: 'og:title', content: 'Simulateur juridique gratuit — Sankofa One' },
      { property: 'og:description', content: 'EI, SARL ou SAS ? Diagnostic gratuit en 7 questions et assistante IA multilingue.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: Simulator,
});

function Simulator() {
  const [answers, setAnswers] = useState<Answers>({});
  const step = QUESTIONS.findIndex(q => !answers[q.id]);
  const done = step === -1 || (answers.stage === 'EXISTING') || (answers.purpose === 'NONPROFIT');
  const result = done ? simulate(answers) : null;
  const q = QUESTIONS[step];
  const form = result?.recommended ?? '';
  const isForm = ['EI', 'SARL', 'SARLU', 'SAS', 'SASU'].includes(form);
  const est = isForm ? quote(form) : null;
  return <div className="sim">
    <header className="sim-top"><img src={logo.url} alt="Sankofa One by Legalis Africa" /><Link to="/">Mon espace →</Link></header>
    <main className="sim-main">
      <div style={{ display: 'grid', gap: '1.5rem', minWidth: 0 }}>
        <section className="sim-card" aria-live="polite">
          {!done && q ? <>
            <span className="sim-badge">Diagnostic gratuit · sans inscription</span>
            <h1>Quelle forme juridique pour votre projet ?</h1>
            <p className="sim-note">Étape {step + 1}/7</p>
            <div className="sim-progress"><span style={{ width: `${(step / 7) * 100}%` }} /></div>
            <h2>{q.q}</h2>
            <div className="sim-options">{q.a.map(([code, label]) => <button key={code} onClick={() => setAnswers(a => ({ ...a, [q.id]: code }))}>{label}</button>)}</div>
            {step > 0 && <Button variant="ghost" className="mt-3" onClick={() => { const prev = QUESTIONS[step - 1]!.id; setAnswers(a => { const n = { ...a }; delete n[prev]; return n; }); }}><ArrowLeft />Retour</Button>}
          </> : result && <div className="sim-result">
            <span className="sim-badge">Pré-diagnostic non opposable · {result.rulesetVersion}</span>
            <p>Piste recommandée</p><strong>{result.recommended}</strong>
            {result.alternative && <p>Alternative : <b>{result.alternative}</b></p>}
            <ul>{result.reasons.map(r => <li key={r}>{r}</li>)}</ul>
            {result.requiresHumanReview && <p className="sim-note">Un juriste Legalis Africa vérifiera votre cas avant toute démarche.</p>}
            {est && <><h2>Estimation des frais</h2><table className="sim-table"><tbody>{est.lines.map(l => <tr key={l.label}><td>{l.label}</td><td>{fcfa(l.amount)}</td></tr>)}<tr className="total"><td>Total indicatif</td><td>{fcfa(est.total)}</td></tr></tbody></table>
              <p className="sim-note">Frais CEPICI de base selon les fiches officielles (29/10/2026). S’ajoutent selon le cas : bail (2,5 % des loyers + 500 FCFA/page), PV taxable 25 000 FCFA, code import-export 30 000 FCFA, notaire. Montants à confirmer sur dossier.</p></>}
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><Button asChild><Link to="/">Sauvegarder et poursuivre</Link></Button><Button variant="outline" onClick={() => setAnswers({})}><RotateCcw />Recommencer</Button></div>
          </div>}
        </section>
        <section className="sim-card"><h2>Abonnements</h2><div className="sim-plans">{SUBSCRIPTIONS.map(s => <div key={s.code}><span>{s.label}</span><b>{s.monthly ? `${fcfa(s.monthly)}/mois` : 'Sur devis'}</b>{s.code !== 'GE' && <PayButton product={s.code as 'TPE' | 'PME'} label="S’abonner" />}</div>)}</div><PayButton product="FORMALISATION" label="Payer les honoraires de formalisation (20 000 FCFA)" /><p className="sim-note">Formalisation : 20 000 FCFA d’honoraires Sankofa, hors frais réglementaires CEPICI.</p></section>
      </div>
      <Assistant />
    </main>
  </div>;
}

type Msg = { role: 'user' | 'assistant'; content: string };
function Assistant() {
  const ask = useServerFn(askAssistant);
  const [lang, setLang] = useState('fr');
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', content: 'Bonjour, je suis **Djeli**. Posez-moi vos questions sur la création de votre entreprise, dans votre langue.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); if (!busy) input.current?.focus(); }, [msgs, busy]);
  async function send() {
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try { const r = await ask({ data: { lang, messages: next.slice(1).slice(-30) } }); setMsgs(m => [...m, { role: 'assistant', content: r.text }]); }
    catch { setMsgs(m => [...m, { role: 'assistant', content: 'Connectez-vous à votre espace Sankofa One pour discuter avec Djeli.' }]); }
    finally { setBusy(false); }
  }
  return <section className="sim-card sim-chat" aria-label="Assistante Djeli">
    <div className="sim-chat-head"><div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><span className="sim-avatar" aria-hidden>D</span><div><b>Djeli</b><div className="sim-note">Assistante Sankofa · information générale</div></div></div>
      <select aria-label="Langue" value={lang} onChange={e => setLang(e.target.value)}>{LANGUAGES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></div>
    <div className="sim-msgs">{msgs.map((m, i) => <div key={i} className={`sim-msg ${m.role}`}>{m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : m.content}</div>)}{busy && <div className="sim-msg assistant sim-note">Djeli écrit…</div>}<div ref={end} /></div>
    <form className="sim-compose" onSubmit={e => { e.preventDefault(); void send(); }}><textarea ref={input} rows={2} value={text} maxLength={4000} placeholder="Écrivez votre question…" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Envoyer"><Send /></Button></form>
    <p className="sim-note">Les langues locales sont en cours de validation par des locuteurs natifs. Ne partagez pas de pièce d’identité ici.</p>
  </section>;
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
