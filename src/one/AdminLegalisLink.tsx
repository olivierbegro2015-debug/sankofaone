// Back-office: guided 3-step link between Sankofa One and Legalis Africa (e-DFE site).
// The key and signing secret are never rendered as text: copy buttons only, wiped from memory after use or 10 minutes.
import { useEffect, useRef, useState } from 'react';
import { Copy, KeyRound, Check } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';

type Secrets = { apiKey: string; webhookSecret: string | null; publicId: string; webhookUrl: string | null; teamAlerts: boolean };

export function AdminLegalisLink({ onCreated }: { onCreated: () => void }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ agreementReference: '', contactEmail: '', webhookUrl: '', teamAlerts: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<Record<string, boolean>>({});
  const secrets = useRef<Secrets | null>(null);
  const [done, setDone] = useState<Omit<Secrets, 'apiKey' | 'webhookSecret'> & { hasSecret: boolean } | null>(null);
  const [wiped, setWiped] = useState(false);

  const wipe = () => { secrets.current = null; setWiped(true); };
  useEffect(() => { if (!done) return; const t = setTimeout(wipe, 10 * 60_000); return () => clearTimeout(t); }, [done]);
  useEffect(() => () => { secrets.current = null; }, []);

  async function create() {
    setBusy(true); setError('');
    try {
      const r = await request<{ client: { publicId: string }; apiKey: string; webhook: { url: string; secret: string } | null; teamAlerts: boolean }>('/v2/admin/api-clients/legalis-setup', { method: 'POST', body: JSON.stringify({ ...form, webhookUrl: form.webhookUrl.trim() || undefined }) });
      secrets.current = { apiKey: r.apiKey, webhookSecret: r.webhook?.secret ?? null, publicId: r.client.publicId, webhookUrl: r.webhook?.url ?? null, teamAlerts: r.teamAlerts };
      setDone({ publicId: r.client.publicId, webhookUrl: r.webhook?.url ?? null, teamAlerts: r.teamAlerts, hasSecret: Boolean(r.webhook) });
      setWiped(false); setStep(4); onCreated();
    } catch (e) { setError(e instanceof Error ? e.message : L('Création impossible.')); } finally { setBusy(false); }
  }
  async function copy(which: 'apiKey' | 'webhookSecret') {
    const v = secrets.current?.[which];
    if (!v) return;
    try { await navigator.clipboard.writeText(v); setCopied(c => ({ ...c, [which]: true })); } catch { setError(L('Copie impossible : autorise le presse-papiers puis réessaie.')); }
  }

  return <section className="c5-panel" aria-labelledby="legalis-link-title">
    <h2 id="legalis-link-title" className="c5-panel-title">{L('Relier Legalis Africa (e-DFE)')}</h2>
    <ol className="c5-steps" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', listStyle: 'none', padding: 0 }}>
      {[L('Convention'), L('Site e-DFE'), L('Alertes équipe'), L('Clé')].map((t, i) => <li key={t}><span className={`c5-badge ${step === i + 1 ? '' : 'warm'}`}>{i + 1}. {t}</span></li>)}
    </ol>
    {error && <p role="alert" className="c5-note">{error}</p>}

    {step === 1 && <div className="c5-form">
      <label className="c5-field">{L('Référence de la convention Legalis Africa')}<input required maxLength={160} value={form.agreementReference} onChange={e => setForm({ ...form, agreementReference: e.target.value })} /></label>
      <label className="c5-field">{L('E-mail technique Legalis Africa')}<input type="email" maxLength={160} value={form.contactEmail} onChange={e => setForm({ ...form, contactEmail: e.target.value })} /></label>
      <div className="c5-actions c5-span"><Button type="button" disabled={form.agreementReference.trim().length < 3} onClick={() => setStep(2)}>{L('Suivant')}</Button></div>
    </div>}

    {step === 2 && <div className="c5-form">
      <label className="c5-field c5-span">{L('Adresse de réception du site e-DFE (https, facultatif)')}<input type="url" placeholder="https://" maxLength={500} value={form.webhookUrl} onChange={e => setForm({ ...form, webhookUrl: e.target.value })} /></label>
      <p className="c5-span"><small>{L('Sankofa One y enverra un message signé à chaque nouveauté d’un client qui a donné son accord. Sans adresse, e-DFE lit les informations avec la clé.')}</small></p>
      <div className="c5-actions c5-span"><Button type="button" variant="outline" onClick={() => setStep(1)}>{L('Retour')}</Button><Button type="button" onClick={() => setStep(3)}>{L('Suivant')}</Button></div>
    </div>}

    {step === 3 && <div className="c5-form">
      <label className="c5-check c5-span"><input type="checkbox" checked={form.teamAlerts} onChange={e => setForm({ ...form, teamAlerts: e.target.checked })} /><span>{L('Prévenir aussi l’équipe dans le back-office et par e-mail à chaque envoi vers Legalis Africa')}</span></label>
      <div className="c5-actions c5-span"><Button type="button" variant="outline" onClick={() => setStep(2)}>{L('Retour')}</Button><Button type="button" disabled={busy} onClick={() => void create()}><KeyRound size={16} />{L('Créer la clé Legalis Africa')}</Button></div>
    </div>}

    {step === 4 && done && <div className="c5-form" role="status">
      <p className="c5-span"><Check size={15} /> {L('Liaison créée.')} {L('Identifiant')} : <code>{done.publicId}</code>{done.webhookUrl ? <> · {L('Envois vers')} <code>{done.webhookUrl}</code></> : null} · {done.teamAlerts ? L('Équipe prévenue') : L('Équipe non prévenue')}</p>
      {wiped ? <p className="c5-span">{L('La clé a été effacée de cet écran. Elle n’est enregistrée nulle part en clair : pour en obtenir une nouvelle, révoque celle-ci et recommence.')}</p> : <>
        <p className="c5-span">{L('La clé ne s’affiche jamais. Copie-la puis colle-la directement dans les réglages du site e-DFE. Elle sera effacée de cet écran dans 10 minutes.')}</p>
        <div className="c5-actions c5-span">
          <Button type="button" variant="outline" onClick={() => void copy('apiKey')}><Copy size={15} />{copied['apiKey'] ? L('Clé copiée') : L('Copier la clé')}</Button>
          {done.hasSecret && <Button type="button" variant="outline" onClick={() => void copy('webhookSecret')}><Copy size={15} />{copied['webhookSecret'] ? L('Secret copié') : L('Copier le secret de signature')}</Button>}
          <Button type="button" onClick={wipe}>{L('C’est collé dans e-DFE : effacer')}</Button>
        </div>
      </>}
    </div>}
  </section>;
}
