// F12 Recovery: one switch for « finish your dossier » reminders, on every channel (app, WhatsApp, e-mail).
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { BellRing } from 'lucide-react';
import { L } from './appI18n';
import { Switch } from '@/components/ui/switch';
import { getRecoveryPref, setRecoveryPref } from './recovery.functions';
import { RECOVERY_MIN_GAP_DAYS } from './recovery';
import './recoveryTerms';

export function RecoveryPrefCard() {
  const load = useServerFn(getRecoveryPref);
  const save = useServerFn(setRecoveryPref);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { load().then(r => setEnabled(r.enabled)).catch(() => setError(L('Chargement impossible. Réessaie.'))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async (v: boolean) => {
    setBusy(true); setError('');
    const r = await save({ data: { enabled: v } }).catch(() => ({ ok: false as const, message: 'Enregistrement impossible. Réessaie.' }));
    if (r.ok) setEnabled(v); else setError(L(r.message));
    setBusy(false);
  };
  return <div className="aux-panel aux-padded">
    <div className="aux-section-title"><BellRing size={20} /><h3>{L('Rappels pour finir mon dossier')}</h3></div>
    <ul className="aux-security-list"><li style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' }}>
      <span><strong>{L('Me rappeler ce qui manque')}</strong><br /><small>{L('Au plus un rappel tous les {n} jours, dans l’application, sur WhatsApp si tu l’as accepté, et par e-mail.').replace('{n}', String(RECOVERY_MIN_GAP_DAYS))}</small></span>
      <Switch checked={enabled !== false} disabled={busy || enabled === null} onCheckedChange={v => void toggle(v)} aria-label={L('Rappels pour finir mon dossier')} />
    </li></ul>
    {error && <p role="alert" className="aux-feedback aux-error">{error}</p>}
  </div>;
}
