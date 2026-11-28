// Visite guidée de l'espace client : s'ouvre à la première visite (préférence d'affichage locale), relançable à tout moment.
import { useEffect, useState } from 'react';
import { Compass, X } from 'lucide-react';
import { L } from './appI18n';

const KEY = 'sankofa.tour.v1';
const STEPS = [
  { t: 'Bienvenue dans ton espace', d: 'Ici, tu crées ton entreprise, tu la gères et tu la fais grandir. Cette visite dure une minute.' },
  { t: 'Ma prochaine action', d: 'La carte en haut te dit quoi faire maintenant. Clique « Compléter » pour avancer.' },
  { t: 'Passeport de confiance', d: 'Il montre ce qui est prouvé sur ton activité. Tu peux le partager avec une banque ou un client.' },
  { t: 'Créer', d: 'Ton dossier en 4 étapes : mon projet, moi, mes papiers, je vérifie. Seule la pièce d’identité est obligatoire.' },
  { t: 'Gérer, Sécuriser, Développer', d: 'Factures et impôts, contrats et papiers, financement : tout est dans le menu à gauche.' },
  { t: 'Djeli IA', d: 'Pose tes questions à Djeli dans la langue de ton pays. Il explique, l’équipe Legalis Africa vérifie.' },
  { t: 'Mes dossiers', d: 'Suis chaque demande, étape par étape, jusqu’à la preuve officielle.' },
];

export function GuidedTour() {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => { try { if (!localStorage.getItem(KEY)) setStep(0); } catch { /* stockage indisponible */ } }, []);
  const close = () => { setStep(null); try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } };
  const s = step === null ? null : STEPS[step];
  return <>
    <button type="button" className="c5-btn small secondary" onClick={() => setStep(0)}><Compass size={14} />{L('Visite guidée')}</button>
    {s && <div role="dialog" aria-modal="true" aria-label={L('Visite guidée')} className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
      <div className="c5-panel w-full max-w-md">
        <div className="flex items-start justify-between gap-3">
          <div><small className="c5-td-sub">{step! + 1} / {STEPS.length}</small><h2 className="c5-panel-title">{L(s.t)}</h2></div>
          <button type="button" className="c5-btn small secondary" aria-label={L('Fermer')} onClick={close}><X size={14} /></button>
        </div>
        <p>{L(s.d)}</p>
        <div className="c5-fix-actions mt-3">
          {step! > 0 && <button type="button" className="c5-btn small secondary" onClick={() => setStep(step! - 1)}>{L('Précédent')}</button>}
          {step! < STEPS.length - 1 ? <button type="button" className="c5-btn small" onClick={() => setStep(step! + 1)}>{L('Suivant')}</button>
            : <button type="button" className="c5-btn small" onClick={close}>{L('Terminer')}</button>}
        </div>
      </div>
    </div>}
  </>;
}
