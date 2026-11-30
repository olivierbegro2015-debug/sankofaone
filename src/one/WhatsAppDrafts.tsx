import { useEffect, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L } from './appI18n';
import { nativeFields, type WaDraft } from './whatsappNative';
import { useServerFn } from '@tanstack/react-start';
import { startPayment } from './payments.functions';
import { SignatureDialog } from './SignatureDialog';
import { PAYABLE } from './payments';

type DraftView = WaDraft & { role?: string; documents?: { id: string; name: string; mime_type: string; category: string }[]; invoices?: { id: string; title: string; revision?: number }[]; records?: { id: string; title: string; revision: number; status: string }[] };
type SecureResult = { kind?: string; product?: 'FORMALISATION' | 'TPE' | 'PME' | 'UPGRADE'; businessId?: string; requestId?: string; document?: { id: string; name: string }; defaultName?: string; ready?: boolean; missing?: string[]; status?: string; reference?: string | null; warning?: string | null; errorMessage?: string | null };
const needsSensitiveConsent = (d: WaDraft) => ['changes', 'payments'].includes(d.feature) || (d.feature === 'fne' && d.values['fneAction'] === 'SEND') || (d.feature === 'dossiers' && d.values['dossierAction'] === 'SUBMIT');

export function WhatsAppDrafts() {
  const [drafts, setDrafts] = useState<DraftView[]>([]);
  const pay = useServerFn(startPayment);
  const [sensitiveConfirmed, setSensitiveConfirmed] = useState(false);
  const [documentId, setDocumentId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [recordId, setRecordId] = useState('');
  const [mandatorName, setMandatorName] = useState('');
  const [mandateId, setMandateId] = useState('');
  const [acceptUnscanned, setAcceptUnscanned] = useState(false);
  const [signature, setSignature] = useState<SecureResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const refresh = async () => { setBusy(true); setError(''); try { setDrafts(await request<DraftView[]>('/v2/wa-drafts')); setConfirmed(false); setSensitiveConfirmed(false); setDocumentId(''); setInvoiceId(''); setRecordId(''); setMandateId(''); setMandatorName(''); setAcceptUnscanned(false); } catch (e) { setError(e instanceof Error ? e.message : L('Lecture impossible.')); } finally { setBusy(false); } };
  useEffect(() => { void refresh(); }, []);
  const save = async (d: DraftView) => {
    if (!confirmed) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const selected = d.feature === 'fne' ? d.invoices?.find(r => r.id === invoiceId) : d.records?.find(r => r.id === recordId);
      const result = await request<SecureResult>(`/v2/wa-drafts/${d.id}/confirm`, { method: 'POST', body: JSON.stringify({ confirmed: true, sensitiveConfirmed, documentId, invoiceId, recordId, ...(selected ? { expectedRevision: selected.revision } : {}), acceptUnscanned, ...(d.feature === 'changes' && d.role !== 'OWNER' ? { mandate: { documentId: mandateId, mandatorName, confirmed: sensitiveConfirmed } } : {}) }) });
      if (result.ready === false) { setError((result.missing ?? [L('Complète les informations et les pièces de ton dossier.')]).join(' · ')); return; }
      if (result.kind === 'payment' && result.product && result.businessId && result.requestId) {
        const checkout = await pay({ data: { product: result.product, businessId: result.businessId, requestId: result.requestId } });
        if (checkout.ok) window.location.assign(checkout.url); else setError(L(checkout.message));
        return;
      }
      if (result.kind === 'signature' && result.document && result.businessId) { setSignature(result); return; }
      if (result.kind === 'fne-result') { setDrafts([]); setMessage(result.status === 'SIGNED' && result.reference ? `${L('Certifiée par la FNE')} · ${result.reference}${result.warning ? ` · ${L(result.warning)}` : ''}` : result.status === 'REJECTED' ? L(result.errorMessage ?? 'La FNE a refusé cette facture.') : L('Cette facture n’a pas encore été transmise à la FNE.')); return; }
      setDrafts([]); setMessage(result.ready === true ? L('Les documents préparés sont disponibles dans ton coffre. Aucun dépôt officiel effectué.') : d.feature === 'fne' ? L('Réponse de la DGI reçue. Consulte la facture dans Gérer.') : d.feature === 'changes' ? L('Demande transmise pour préparation. Aucun paiement, signature ou dépôt officiel effectué.') : L('Démarche enregistrée. Retrouve-la dans tes entreprises ou dans le module concerné. Aucun paiement, signature ou dépôt officiel effectué.'));
    }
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
      <dl className="aux-definition-list">{nativeFields(d).map(field => <div key={field.key}><dt>{L(field.label[0])}</dt><dd className="break-words">{field.type === 'media' ? L('Pièce reçue sur WhatsApp, à contrôler') : field.type === 'boolean' ? L(d.values[field.key] ? 'Oui' : 'Non') : String(d.values[field.key] ?? '')}</dd></div>)}</dl>
      {['dossiers', 'ledger', 'tax-profile'].includes(d.feature) || (d.feature === 'documents' && d.values['documentAction'] === 'SIGN') ? <label className="grid gap-2 my-4">{L(d.feature === 'dossiers' ? 'CNI ou passeport de cette entreprise (facultatif pour un brouillon)' : 'Pièce de cette entreprise')}<select className="c5-input min-w-0 w-full" value={documentId} disabled={busy} onChange={e => setDocumentId(e.target.value)}><option value="">{L('Choisir une pièce')}</option>{(d.documents ?? []).filter(doc => ['tax-profile', 'dossiers'].includes(d.feature) ? doc.category !== 'Formalisation' : d.feature === 'documents' ? doc.mime_type === 'application/pdf' && doc.name === d.values['documentName'] : true).map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></label> : null}
      {d.feature === 'dossiers' && d.values['dossierAction'] !== 'NEW' && <label className="grid gap-2 my-4">{L('Dossier de cette entreprise')}<select className="c5-input w-full" value={recordId} disabled={busy} onChange={e => setRecordId(e.target.value)}><option value="">{L('Choisir un dossier')}</option>{d.records?.map(r => <option key={r.id} value={r.id}>{r.title} · {r.status}</option>)}</select></label>}
      {d.feature === 'fne' && d.values['fneAction'] !== 'CREATE' && <label className="grid gap-2 my-4">{L('Facture de cette entreprise')}<select className="c5-input min-w-0 w-full" value={invoiceId} disabled={busy} onChange={e => setInvoiceId(e.target.value)}><option value="">{L('Choisir une facture')}</option>{d.invoices?.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
      {d.feature === 'changes' && d.role !== 'OWNER' && <fieldset className="grid gap-2 my-4"><legend>{L('Procuration ou mandat officiel')}</legend><label>{L('Nom du dirigeant')}<input className="c5-input w-full" value={mandatorName} disabled={busy} onChange={e => setMandatorName(e.target.value)} maxLength={160} /></label><select className="c5-input w-full" aria-label={L('Pièce du mandat')} value={mandateId} disabled={busy} onChange={e => setMandateId(e.target.value)}><option value="">{L('Choisir une pièce')}</option>{d.documents?.map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></fieldset>}
      {d.feature === 'payments' && <p>{d.values['product'] === 'UPGRADE' ? L('Le supplément sera calculé selon les jours payés restants.') : `${PAYABLE[d.values['product'] as 'FORMALISATION' | 'TPE' | 'PME']?.amount.toLocaleString()} FCFA`}</p>}
      {needsSensitiveConsent(d) && <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={sensitiveConfirmed} disabled={busy} onChange={e => setSensitiveConfirmed(e.target.checked)} /><span>{L(d.feature === 'changes' ? 'Je confirme être le dirigeant ou agir sur mandat officiel et je confie la préparation de cette modification à Legalis Africa.' : d.feature === 'dossiers' ? 'Je confirme les informations et confie explicitement mon dossier à Legalis Africa pour contrôle.' : d.feature === 'fne' ? 'Je demande explicitement l’envoi de cette facture à la DGI. Cet envoi utilise la clé de mon entreprise.' : 'Je confirme cette offre et souhaite ouvrir le paiement sécurisé. Aucun paiement n’est confirmé par WhatsApp.')}</span></label>}
      {d.feature === 'documents' && d.values['documentAction'] === 'UPLOAD' && <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={acceptUnscanned} disabled={busy} onChange={e => setAcceptUnscanned(e.target.checked)} /><span>{L('Si l’antivirus ne peut pas confirmer cette pièce saine, je confirme connaître son origine et demande son ajout. Une pièce dangereuse ou suspecte reste bloquée.')}</span></label>}
      <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} /><span>{L('Je confirme l’exactitude de ces réponses et demande leur enregistrement.')}</span></label>
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy || !confirmed || (needsSensitiveConsent(d) && !sensitiveConfirmed) || (d.feature === 'dossiers' && d.values['dossierAction'] !== 'NEW' && !recordId) || ((['ledger', 'tax-profile'].includes(d.feature) || (d.feature === 'documents' && d.values['documentAction'] === 'SIGN')) && !documentId) || (d.feature === 'fne' && d.values['fneAction'] !== 'CREATE' && !invoiceId) || (d.feature === 'changes' && d.role !== 'OWNER' && (!mandateId || !mandatorName.trim()))} onClick={() => void save(d)}><Check size={16} />{busy ? L('Enregistrement…') : L(d.feature === 'payments' ? 'Ouvrir le paiement sécurisé' : d.feature === 'fne' && d.values['fneAction'] === 'SEND' ? 'Envoyer à la DGI' : d.feature === 'fne' && d.values['fneAction'] === 'STATUS' ? 'Voir le résultat FNE' : d.feature === 'documents' && d.values['documentAction'] === 'SIGN' ? 'Préparer ma signature' : 'Enregistrer cette démarche')}</Button><Button type="button" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await request(`/v2/wa-drafts/${d.id}/dismiss`, { method: 'POST', body: JSON.stringify({ confirmed: true }) }); setDrafts([]); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(false); } }}>{L('Fermer cette saisie')}</Button></div>
    </div>)}
    <SignatureDialog {...(signature?.businessId ? { businessId: signature.businessId } : {})} document={signature?.document ?? null} defaultName={signature?.defaultName ?? ''} onClose={() => setSignature(null)} onSigned={() => { setSignature(null); setMessage(L('Document signé. La version signée est conservée dans le coffre.')); const d = drafts[0]; if (d) void request(`/v2/wa-drafts/${d.id}/dismiss`, { method: 'POST', body: JSON.stringify({ confirmed: true }) }).then(() => setDrafts([])).catch(e => setError(e instanceof Error ? e.message : L('Ferme cette saisie après avoir vérifié le document signé.'))); }} />
  </section>;
}