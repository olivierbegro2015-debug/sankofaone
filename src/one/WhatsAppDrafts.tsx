import { useEffect, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { nativeFields, type WaDraft } from './whatsappNative';

export function WhatsAppDrafts() {
  const [drafts, setDrafts] = useState<WaDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const refresh = async () => { setBusy(true); setError(''); try { setDrafts(await request<WaDraft[]>('/v2/wa-drafts')); setConfirmed(false); } catch (e) { setError(e instanceof Error ? e.message : L('Lecture impossible.')); } finally { setBusy(false); } };
  useEffect(() => { void refresh(); }, []);
  const save = async (d: WaDraft) => {
    if (!confirmed) return;
    setBusy(true); setError(''); setMessage('');
    try { await request(`/v2/wa-drafts/${d.id}/confirm`, { method: 'POST', body: JSON.stringify({ confirmed: true }) }); setDrafts([]); setMessage(L('Démarche enregistrée. Retrouve-la dans tes entreprises ou dans le module concerné. Aucun paiement, signature ou dépôt officiel effectué.')); }
    catch (e) { setError(e instanceof Error ? e.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };
  return <section className="aux-panel aux-padded" aria-label={L('Démarches WhatsApp à confirmer')}>
    <div className="aux-section-title"><Check size={20} /><h3>{L('Démarches WhatsApp à confirmer')}</h3><Button type="button" variant="ghost" size="icon" aria-label={L('Actualiser les démarches WhatsApp')} title={L('Actualiser')} disabled={busy} onClick={() => void refresh()}><RefreshCw size={16} /></Button></div>
    {error && <p role="alert" className="one-error">{error}</p>}
    {message && <p role="status" className="aux-body-copy">{message}</p>}
    {!drafts.length && !message && !error && <p className="aux-small-copy">{busy ? L('Chargement…') : L('Aucune démarche à confirmer.')}</p>}
    {drafts.map(d => <div key={d.id}>
      <strong>{d.businessName || String(d.values['name'] ?? '')} · {d.country}</strong>
      <dl className="aux-definition-list">{nativeFields(d).map(field => <div key={field.key}><dt>{L(field.label[0])}</dt><dd className="break-words">{String(d.values[field.key] ?? '')}</dd></div>)}</dl>
      <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} /><span>{L('Je confirme l’exactitude de ces réponses et demande leur enregistrement.')}</span></label>
      <Button type="button" disabled={busy || !confirmed} onClick={() => void save(d)}><Check size={16} />{busy ? L('Enregistrement…') : L('Enregistrer cette démarche')}</Button>
    </div>)}
  </section>;
}