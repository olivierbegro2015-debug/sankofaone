// Client settings: WhatsApp alerts per module used (Créer, Gérer, Sécuriser, Développer).
import '@/one/lot12Terms';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { BellRing } from 'lucide-react';
import { L, appLang, appLocale } from './appI18n';
import { getWaAlertSettings, setWaAlertPref, type WaAlertSettings } from './whatsappAlerts.functions';
import { setConsent } from './privacy.functions';
import { MODULE_LABEL, renderAlert } from './whatsappAlerts';
import { Switch } from '@/components/ui/switch';

const STATUS: Record<string, string> = { PENDING: 'En attente', ACCEPTED: 'Envoyée', FAILED: 'Échec', SKIPPED: 'Non envoyée', EXPIRED: 'Expirée' };

export function WhatsAppAlertsCard({ businessId }: { businessId: string }) {
  const load = useServerFn(getWaAlertSettings);
  const save = useServerFn(setWaAlertPref);
  const consent = useServerFn(setConsent);
  const [s, setS] = useState<WaAlertSettings | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () => load({ data: { businessId } }).then(setS).catch(() => setError(L('Chargement impossible. Réessaie.')));
  useEffect(() => { void refresh(); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async (module: 'CREATE' | 'MANAGE' | 'SECURE' | 'GROW', enabled: boolean) => {
    setBusy(true); setError('');
    const r = await save({ data: { module, enabled } }).catch(() => ({ ok: false as const, message: L('Enregistrement impossible. Réessaie.') }));
    if (!r.ok) setError(L(r.message)); else await refresh();
    setBusy(false);
  };
  // Alerts need a clear « oui » from the client: without it, nothing is sent.
  const agree = async () => {
    setBusy(true); setError('');
    const r = await consent({ data: { purpose: 'whatsapp_updates', granted: true } }).catch(() => ({ ok: false as const, message: L('Enregistrement impossible. Réessaie.') }));
    if (!r.ok) setError(L('message' in r ? r.message : 'Enregistrement impossible. Réessaie.')); else await refresh();
    setBusy(false);
  };
  const needsYes = Boolean(s && s.linked && (s.optedOut || s.consent !== true));
  const blocked = s && (!s.linked ? L('Relie d’abord ton numéro WhatsApp à ton compte.') : s.optedOut || s.consent === false ? L('Tu as arrêté les messages WhatsApp (STOP ou « Mes données »). Réactive-les pour recevoir ces alertes.') : s.consent !== true ? L('Tu ne reçois aucune alerte WhatsApp tant que tu n’as pas dit oui.') : '');
  return <div className="aux-panel aux-padded">
    <div className="aux-section-title"><BellRing size={20} /><h3>{L('Alertes WhatsApp')}</h3></div>
    <p className="aux-small-copy">{L('Reçois sur WhatsApp les étapes importantes des modules que tu utilises. Tu choisis module par module ; tu peux écrire STOP à tout moment.')}</p>
    {!s ? <p className="aux-small-copy">{L('Chargement…')}</p> : <>
      {!s.channel && <p className="aux-note">{L('Le canal WhatsApp Business de SANKOFA ONE n’est pas encore activé : tes alertes restent dans ton espace en attendant, puis WhatsApp prendra le relais.')}</p>}
      {blocked && <p className="aux-note">{blocked}</p>}
      {needsYes && <button type="button" className="aux-button aux-primary" disabled={busy} onClick={() => void agree()}>{L('Oui, je veux les alertes WhatsApp')}</button>}
      <ul className="aux-security-list">{s.modules.map(m => <li key={m.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <span><strong>{L(MODULE_LABEL[m.id])}</strong><br /><small>{m.inUse ? m.types.map(t => L(t)).join(' · ') : L('Module pas encore utilisé pour cette entreprise.')}</small></span>
        <Switch checked={m.enabled} disabled={busy || !m.inUse || Boolean(blocked)} onCheckedChange={v => void toggle(m.id, v)} aria-label={`${L('Alertes WhatsApp')} · ${L(MODULE_LABEL[m.id])}`} />
      </li>)}</ul>
      <details><summary>{L('Exemple de message')}</summary><p className="aux-small-copy">{renderAlert('tax_deadline', appLang(), [L('Déclaration mensuelle'), new Date(Date.now() + 7 * 864e5).toLocaleDateString(appLocale())])}</p></details>
      {s.recent.length > 0 && <details><summary>{L('Dernières alertes')}</summary><ul className="aux-small-copy">{s.recent.map((r, i) => <li key={i}>{L(r.type)} · {L(STATUS[r.status] ?? r.status)}{r.delivery && r.delivery !== 'accepted' ? ` · ${r.delivery}` : ''} · {new Date(r.createdAt).toLocaleString(appLocale(), { dateStyle: 'short', timeStyle: 'short' })}</li>)}</ul></details>}
    </>}
    {error && <p role="alert" className="aux-feedback aux-error">{error}</p>}
  </div>;
}
