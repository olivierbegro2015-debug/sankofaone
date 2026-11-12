// Client settings: activity e-mails (dossier received, appointment reminder), each switchable.
import './emailTerms';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Mail } from 'lucide-react';
import { L, appLocale } from '../appI18n';
import { getEmailSettings, setEmailPref, type EmailSettings } from './activityEmails.functions';
import { EMAIL_KIND_LABEL, type EmailKind } from './activityEmails';
import { Switch } from '@/components/ui/switch';

const STATUS: Record<string, string> = { PENDING: 'En cours d’envoi', SENT: 'Envoyé', SUPPRESSED: 'Non envoyé (adresse bloquée ou désabonnée)', FAILED: 'Échec, nouvel essai prévu' };

export function EmailAlertsCard() {
  const load = useServerFn(getEmailSettings);
  const save = useServerFn(setEmailPref);
  const [s, setS] = useState<EmailSettings | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => load().then(setS).catch(() => setError(L('Chargement impossible. Réessaie.')));
  useEffect(() => { void refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async (kind: EmailKind, enabled: boolean) => {
    setBusy(true); setError('');
    const r = await save({ data: { kind, enabled } }).catch(() => ({ ok: false as const, message: L('Enregistrement impossible. Réessaie.') }));
    if (!r.ok) setError(L(r.message)); else await refresh();
    setBusy(false);
  };
  return <div className="aux-panel aux-padded">
    <div className="aux-section-title"><Mail size={20} /><h3>{L('E-mails d’activité')}</h3></div>
    <p className="aux-small-copy">{L('Reçois par e-mail la confirmation de réception de ton dossier et un rappel avant tes rendez-vous. Les e-mails sont écrits dans la langue officielle du pays de ton entreprise.')}</p>
    {!s ? <p className="aux-small-copy">{L('Chargement…')}</p> : <>
      {s.address ? <p className="aux-small-copy">{L('Adresse utilisée')} : <strong>{s.address}</strong></p> : <p className="aux-note">{L('Ton compte n’a pas d’adresse e-mail : ces messages restent dans ton espace et sur WhatsApp.')}</p>}
      <ul className="aux-security-list">{s.kinds.map(k => <li key={k.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <span><strong>{L(EMAIL_KIND_LABEL[k.id].label)}</strong><br /><small>{L(EMAIL_KIND_LABEL[k.id].detail)}</small></span>
        <Switch checked={k.enabled} disabled={busy || !s.address} onCheckedChange={v => void toggle(k.id, v)} aria-label={`${L('E-mails d’activité')} · ${L(EMAIL_KIND_LABEL[k.id].label)}`} />
      </li>)}</ul>
      {s.recent.length > 0 && <details><summary>{L('Derniers e-mails')}</summary><ul className="aux-small-copy">{s.recent.map((r, i) => <li key={i}>{L(EMAIL_KIND_LABEL[r.kind]?.label ?? r.kind)} · {L(STATUS[r.status] ?? r.status)} · {new Date(r.createdAt).toLocaleString(appLocale(), { dateStyle: 'short', timeStyle: 'short' })}</li>)}</ul></details>}
    </>}
    {error && <p role="alert" className="aux-feedback aux-error">{error}</p>}
  </div>;
}
