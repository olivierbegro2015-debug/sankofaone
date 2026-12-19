// Cahier du 17 décembre, UX-05 : bouton « Masquer les montants » pour un téléphone partagé ou un lieu public.
import { Eye, EyeOff } from 'lucide-react';
import { L } from './appI18n';
import { setHideAmounts, useHideAmounts } from './amountPrivacy';
import './lotBTerms';

export function AmountToggle() {
  const hidden = useHideAmounts();
  return <p className="c5-amount-toggle">
    <button type="button" className="c5-btn secondary small" aria-pressed={hidden} onClick={() => setHideAmounts(!hidden)}>
      {hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />} {L(hidden ? 'Afficher les montants' : 'Masquer les montants')}
    </button>
    {hidden && <small role="status">{L('Montants masqués sur ce téléphone. Rien n’est effacé.')}</small>}
  </p>;
}
