import { useId } from 'react';
import { Gauge } from 'lucide-react';
import { L } from './appI18n';
import { setDataSaver, useDataSaver } from './dataSaver';
import './v5/digitalTerms';
import './dataSaver.css';

/** On/off switch for « Économie de données » (footer of public pages and settings). */
export function DataSaverToggle({ compact }: { compact?: boolean }) {
  const on = useDataSaver();
  const id = useId();
  return <div className={`ds-toggle${compact ? ' compact' : ''}`}>
    <Gauge size={compact ? 16 : 20} aria-hidden />
    <div className="ds-text">
      <strong id={id}>{L('Économie de données')}</strong>
      <span>{on ? L('Activée : moins d’images, pages plus légères.') : L('Pour une connexion lente ou un petit forfait.')}</span>
    </div>
    <button type="button" role="switch" aria-checked={on} aria-labelledby={id} className="ds-switch" onClick={() => setDataSaver(!on)}>
      <span aria-hidden />{on ? L('Oui') : L('Non')}
    </button>
  </div>;
}
