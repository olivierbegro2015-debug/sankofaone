// Partenaires · parcours spécial Carte Jeunes (Côte d'Ivoire), réservé aux jeunes (choix d'Olivier, 20 déc. 2026). Présentation seulement : la demande, la lecture de la
// carte et la remise restent décidées par le serveur (youthCard.server.ts, prepare_sankofa_payment).
import { lazy, Suspense, useEffect, useState } from 'react';
import { BadgeCheck, Check } from 'lucide-react';
import { L } from './appI18n';
import { loginHref } from './loginLink';
import { YOUTH_OFFER } from './youthCard';
import './lotBTerms';

const ClientYouthCard = lazy(() => import('./YouthCard').then(m => ({ default: m.ClientYouthCard })));

/** Return address after sign-in: on the closed list of nextPath.ts. */
export const YOUTH_PATH_NEXT = '/partenaires?carte=1';
export const YOUTH_PATH_STEPS = ['Mon compte', 'Mon numéro et la photo de ma carte', 'Mon avantage'] as const;

export function YouthCardPath({ signedIn, startOpen }: { signedIn: boolean | undefined; startOpen: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (startOpen) { setOpen(true); document.getElementById('carte-jeunes')?.scrollIntoView({ block: 'start' }); } }, [startOpen]);
  // Step follows the card status reported by the form: verified = advantage reached.
  const [verified, setVerified] = useState(false);
  const step = !signedIn ? 0 : verified ? 3 : 1;
  return <section className="c5-panel yc-path" id="carte-jeunes" aria-labelledby="yc-path-title">
    <p className="c5-eyebrow">{L('Côte d’Ivoire')} · Carte Jeunes CIV</p>
    <h2 id="yc-path-title" className="c5-panel-title"><BadgeCheck size={20} aria-hidden /> {L('Parcours Carte Jeunes')}</h2>
    <p className="c5-note">{L('Tu as une Carte Jeunes ? Tu paies moitié prix')} (−{YOUTH_OFFER.pct} %) {L('la création de ton entreprise, les abonnements et la modification d’entreprise. Les frais officiels et les autres paiements ne changent pas.')}</p>
    <ol className="yc-path-steps" aria-label={L('Étapes du parcours Carte Jeunes')}>{YOUTH_PATH_STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}><span aria-hidden>{i < step ? <Check size={13} /> : i + 1}</span>{L(s)}</li>)}</ol>
    {signedIn === undefined ? <p className="c5-note" role="status">{L('Chargement…')}</p>
      : !signedIn ? <div className="c5-actions"><a className="c5-btn" href={loginHref('CI', 'signup', { next: YOUTH_PATH_NEXT })}>{L('Créer mon compte')} →</a><a className="c5-btn secondary" href={loginHref('CI', 'signin', { next: YOUTH_PATH_NEXT })}>{L('J’ai déjà un compte')}</a></div>
      : !open ? <div className="c5-actions"><button type="button" className="c5-btn" onClick={() => setOpen(true)}>{L('Faire reconnaître ma Carte Jeunes')} →</button></div>
      : <Suspense fallback={<p className="c5-note" role="status">{L('Chargement…')}</p>}><ClientYouthCard onStatus={st => setVerified(st === 'verified')} emptyNote={<p className="c5-note">{L('La Carte Jeunes concerne les entreprises de Côte d’Ivoire. Commence par créer ton entreprise, puis reviens ici.')} <a href="/?espace=1#create">{L('Je crée mon entreprise')} →</a></p>} /></Suspense>}
  </section>;
}
