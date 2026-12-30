// Guide de choix en 4 questions, ouvert à la demande : une question par écran, retour sans perte, « Passer ».
import { useEffect, useRef, useState } from 'react';
import { L } from '../appI18n';
import { GUIDE_QUESTIONS, recommendOffer, type GuideAnswers, type GuideResult } from './offerGuide';

const RESULT: Record<GuideResult['kind'], { title: string; text: string }> = {
  CREATE: { title: 'Commence par créer ton entreprise', text: 'Regarde les formes d’entreprise et leur budget avant de choisir un abonnement.' },
  OSC: { title: 'Association ou ONG : sur devis', text: 'Les honoraires commencent à 200 000 FCFA. L’équipe vérifie ton dossier avant tout paiement.' },
  GROUP: { title: 'Offre Groupe : sur devis', text: 'Indique le nombre de sociétés, d’accès et de sites : nous chiffrons ta demande.' },
  PRO: { title: 'Premium / PRO', text: 'Le suivi prioritaire s’ouvre sur demande.' },
  TPE: { title: 'Essentiel / TPE', text: 'Devis, factures, caisse et dépenses : Essentiel couvre ces besoins.' },
  PME: { title: 'Business / PME', text: 'Contrats, registres et préparation au financement sont dans Business.' },
  COMPARE: { title: 'Compare les offres', text: 'Prends ton temps : le tableau montre ce que chaque offre ouvre.' },
};

export function OfferGuide({ onClose, onResult }: { onClose: () => void; onResult: (r: GuideResult) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<GuideAnswers>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [step]);
  const q = GUIDE_QUESTIONS[step];
  const result = q ? null : recommendOffer(answers);
  const go = (next: number) => setStep(next);
  return <section className="offers-guide" aria-labelledby="offers-guide-title">
    <div className="offers-guide-head">
      <p className="offers-guide-progress">{q ? `${L('Question')} ${step + 1} / ${GUIDE_QUESTIONS.length}` : L('Ma recommandation')}</p>
      <button type="button" className="c5-link" onClick={onClose}>{L('Passer et comparer')}</button>
    </div>
    <progress max={GUIDE_QUESTIONS.length} value={step} aria-hidden="true" />
    {q ? <>
      <h3 id="offers-guide-title" tabIndex={-1} ref={heading}>{L(q.q)}</h3>
      <div className="offers-guide-choices">{q.a.map(([value, label]) => <button key={value} type="button" className={`cc-choice${answers[q.id] === value ? ' on' : ''}`} aria-pressed={answers[q.id] === value} onClick={() => { setAnswers(a => ({ ...a, [q.id]: value })); go(step + 1); }}>{L(label)}</button>)}</div>
      {step > 0 && <button type="button" className="c5-btn secondary small" onClick={() => go(step - 1)}>{L('Retour')}</button>}
    </> : result && <>
      <h3 id="offers-guide-title" tabIndex={-1} ref={heading}>{L(RESULT[result.kind].title)}</h3>
      <p>{L(RESULT[result.kind].text)}</p>
      {result.informalPath && <p><a className="c5-link" href="/transition">{L('Ton activité n’est pas enregistrée : voir le parcours pas à pas')}</a></p>}
      {result.checkAccess && <p className="c5-note">{L('Vérifie le nombre d’accès compris : ton équipe est plus grande que ce que prévoit cette offre.')}</p>}
      {result.alsoService && <p><a className="c5-link" href="#services">{L('Une seule intervention ? Voir les services à la carte')}</a></p>}
      <div className="c5-actions">
        {result.kind !== 'COMPARE' && <button type="button" className="c5-btn" onClick={() => onResult(result)}>{L('Voir cette offre')}</button>}
        <button type="button" className="c5-btn secondary" onClick={onClose}>{L('Comparer')}</button>
        <button type="button" className="c5-btn secondary" onClick={() => go(0)}>{L('Modifier mes réponses')}</button>
      </div>
    </>}
  </section>;
}
