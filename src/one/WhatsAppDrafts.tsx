import { useEffect, useState } from 'react';
import { Check, RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { L, currentAppLang } from './appI18n';
import { nativeFields, type WaDraft } from './whatsappNative';
import { useServerFn } from '@tanstack/react-start';
import { startPayment } from './payments.functions';
import { SignatureDialog } from './SignatureDialog';
import { PAYABLE, formalizationFee } from './payments';
import { quoteRequiredForm } from './quotes';
import { chargeNoticeLocalOnly, localTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import type { WaReadResult } from './whatsappParity';
import { QuoteCard } from './QuoteCard';

type DraftView = WaDraft & { role?: string; documents?: { id: string; name: string; mime_type: string; category: string }[]; invoices?: { id: string; title: string; revision?: number }[]; records?: { id: string; title: string; revision?: number; status: string }[] };
type SecureResult = { kind?: string; legalForm?: string | null; product?: 'FORMALISATION' | 'TPE' | 'PME' | 'UPGRADE'; businessId?: string; requestId?: string; document?: { id: string; name: string }; defaultName?: string; ready?: boolean; missing?: string[]; status?: string; reference?: string | null; warning?: string | null; errorMessage?: string | null };
const needsSensitiveConsent = (d: WaDraft) => ['changes', 'payments', 'products', 'registration'].includes(d.feature) || (d.feature === 'experts' && d.values['appointmentAction'] === 'CANCEL') || (d.feature === 'record-action' && !['RENAME', 'DRAFT'].includes(String(d.values['recordAction']))) || (d.feature === 'fne' && d.values['fneAction'] === 'SEND') || (d.feature === 'dossiers' && d.values['dossierAction'] === 'SUBMIT');
const needsRecord = (d: WaDraft) => d.feature === 'record-action' || (d.feature === 'experts' && d.values['appointmentAction'] === 'CANCEL') || (d.feature === 'dossiers' && d.values['dossierAction'] !== 'NEW');

export function WhatsAppDrafts() {
  const [drafts, setDrafts] = useState<DraftView[]>([]);
  const pay = useServerFn(startPayment);
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => { void getRates().then(setRates).catch(() => undefined); }, []);
  const [sensitiveConfirmed, setSensitiveConfirmed] = useState(false);
  const [documentId, setDocumentId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [recordId, setRecordId] = useState('');
  const [mandatorName, setMandatorName] = useState('');
  const [mandateId, setMandateId] = useState('');
  const [acceptUnscanned, setAcceptUnscanned] = useState(false);
  const [signature, setSignature] = useState<SecureResult | null>(null);
  // Devis (30 déc.) : une association arrivée de WhatsApp demande, lit, accepte et paie son devis sur cette même page.
  const [quoteFor, setQuoteFor] = useState<{ businessId: string; country: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [reading, setReading] = useState<WaReadResult | null>(null);
  const refresh = async () => { setBusy(true); setError(''); setReading(null); try { setDrafts(await request<DraftView[]>('/v2/wa-drafts')); setConfirmed(false); setSensitiveConfirmed(false); setDocumentId(''); setInvoiceId(''); setRecordId(''); setMandateId(''); setMandatorName(''); setAcceptUnscanned(false); } catch (e) { setError(e instanceof Error ? e.message : L('Lecture impossible.')); } finally { setBusy(false); } };
  useEffect(() => { void refresh(); }, []);
  const save = async (d: DraftView) => {
    if (!confirmed) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const selected = d.feature === 'fne' ? d.invoices?.find(r => r.id === invoiceId) : d.records?.find(r => r.id === recordId);
      const result = await request<SecureResult | WaReadResult>(`/v2/wa-drafts/${d.id}/confirm`, { method: 'POST', body: JSON.stringify({ confirmed: true, sensitiveConfirmed, documentId, invoiceId, recordId, ...(selected && typeof selected.revision === 'number' ? { expectedRevision: selected.revision } : {}), acceptUnscanned, ...(d.feature === 'registration' ? { mandateDocumentId: mandateId } : {}), ...(d.feature === 'changes' && d.role !== 'OWNER' ? { mandate: { documentId: mandateId, mandatorName, confirmed: sensitiveConfirmed } } : {}) }) });
      if (result.kind === 'wa-read' && 'rows' in result) { setReading(result); setDrafts([]); return; }
      if ('rows' in result) return;
      if (result.ready === false) { setError((result.missing ?? [L('Complète les informations et les pièces de ton dossier.')]).join(' · ')); return; }
      if (result.kind === 'payment' && result.product && result.businessId && result.requestId) {
        if (result.product === 'FORMALISATION' && quoteRequiredForm(result.legalForm)) { setQuoteFor({ businessId: result.businessId, country: d.country ?? 'CI' }); return; }
        const charged = result.product === 'FORMALISATION' ? formalizationFee(result.legalForm) : (PAYABLE as Record<string, { amount: number } | undefined>)[result.product]?.amount;
        const notice = charged && d.country ? chargeNoticeLocalOnly(d.country, charged, currentAppLang(), rates) : null;
        if (notice && !window.confirm(notice)) return;
        const checkout = await pay({ data: { product: result.product, businessId: result.businessId, requestId: result.requestId } });
        if (checkout.ok) window.location.assign(checkout.url); else setError(L(checkout.message));
        return;
      }
      if (result.kind === 'signature' && result.document && result.businessId) { setSignature(result); return; }
      if (result.kind === 'fne-result') { setDrafts([]); setMessage(result.status === 'SIGNED' && result.reference ? `${L('Certifiée par la FNE')} · ${result.reference}${result.warning ? ` · ${L(result.warning)}` : ''}` : result.status === 'REJECTED' ? L(result.errorMessage ?? 'La FNE a refusé cette facture.') : L('Cette facture n’a pas encore été transmise à la FNE.')); return; }
      setDrafts([]); setMessage(result.ready === true ? L('Les documents préparés sont disponibles dans ton coffre. Aucun dépôt officiel effectué.') : d.feature === 'fne' ? L('Brouillon de facture préparé ou complété. Aucune certification FNE effectuée.') : d.feature === 'products' ? L('Produit publié sur ton profil. Aucun mouvement de stock enregistré.') : d.feature === 'registration' ? L('Demande de vérification reçue. Ton immatriculation n’est pas encore validée par l’équipe.') : d.feature === 'experts' ? L(d.values['appointmentAction'] === 'CANCEL' ? 'Rendez-vous annulé.' : 'Demande de rendez-vous enregistrée. Un expert doit encore confirmer le créneau.') : d.feature === 'changes' ? L('Demande transmise pour préparation. Aucun paiement, signature ou dépôt officiel effectué.') : L('Démarche enregistrée. Retrouve-la dans tes entreprises ou dans le module concerné. Aucun paiement, signature ou dépôt officiel effectué.'));
    }
    catch (e) { setError(e instanceof Error ? e.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };
  return <section className="aux-panel aux-padded" aria-label={L('Démarches WhatsApp à confirmer')}>
    <div className="aux-section-title"><Check size={20} /><h3>{L('Démarches WhatsApp à confirmer')}</h3><Button type="button" variant="ghost" size="icon" aria-label={L('Actualiser les démarches WhatsApp')} title={L('Actualiser')} disabled={busy} onClick={() => void refresh()}><RefreshCw size={16} /></Button></div>
    {error && <p role="alert" className="one-error">{error}</p>}
    {message && <p role="status" className="aux-body-copy">{message}</p>}
    {reading && <div aria-label={L('Résultat de la consultation WhatsApp')}><h4>{L(reading.title)}</h4><dl className="aux-definition-list">{reading.rows.map((row, i) => <div key={i}><dt className="break-words">{L(row.label)}</dt><dd className="break-words">{L(row.value)}</dd></div>)}</dl>{!reading.rows.length && !reading.download && <p>{L('Aucun élément trouvé.')}</p>}<p className="aux-small-copy">{L(reading.note)}</p>{reading.download && <Button type="button" variant="outline" onClick={() => { if (!reading.download) return; const url = URL.createObjectURL(new Blob([reading.download.content], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = reading.download.filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}><Download size={16} />{L('Télécharger mon export')}</Button>}</div>}
    {!drafts.length && !message && !error && !reading && <p className="aux-small-copy">{busy ? L('Chargement…') : L('Aucune démarche à confirmer.')}</p>}
    {drafts.map(d => <div key={d.id}>
      <strong>{d.businessName || String(d.values['name'] ?? '')} · {d.country}</strong>
      <dl className="aux-definition-list">{nativeFields(d).map(field => <div key={field.key}><dt>{L(field.label[0])}</dt><dd className="break-words">{field.key === 'docType' ? L('Devis') : field.type === 'media' ? L('Pièce reçue sur WhatsApp, à contrôler') : field.type === 'boolean' ? L(d.values[field.key] ? 'Oui' : 'Non') : String(d.values[field.key] ?? '')}</dd></div>)}</dl>
      {['dossiers', 'ledger', 'tax-profile', 'registration'].includes(d.feature) || (d.feature === 'documents' && d.values['documentAction'] === 'SIGN') ? <label className="grid gap-2 my-4">{L(d.feature === 'dossiers' ? (d.values['dossierAction'] === 'ATTACH' ? 'Pièce reçue à ajouter au dossier' : 'CNI ou passeport de cette entreprise (facultatif pour un brouillon)') : 'Pièce de cette entreprise')}<select className="c5-input min-w-0 w-full" value={documentId} disabled={busy} onChange={e => setDocumentId(e.target.value)}><option value="">{L('Choisir une pièce')}</option>{(d.documents ?? []).filter(doc => ['tax-profile', 'dossiers', 'registration'].includes(d.feature) ? doc.category !== 'Formalisation' : d.feature === 'documents' ? doc.mime_type === 'application/pdf' && doc.name === d.values['documentName'] : true).map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></label> : null}
      {needsRecord(d) && <label className="grid gap-2 my-4">{L('Dossier de cette entreprise')}<select className="c5-input w-full" value={recordId} disabled={busy} onChange={e => setRecordId(e.target.value)}><option value="">{L('Choisir un dossier')}</option>{d.records?.map(r => <option key={r.id} value={r.id}>{r.title} · {r.status}</option>)}</select></label>}
      {d.feature === 'registration' && d.values['relation'] !== 'DIRIGEANT' && <label className="grid gap-2 my-4">{L('Mandat ou délégation signée')}<select className="c5-input w-full" value={mandateId} disabled={busy} onChange={e => setMandateId(e.target.value)}><option value="">{L('Choisir une pièce')}</option>{d.documents?.filter(doc => doc.category !== 'Formalisation' && doc.id !== documentId).map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></label>}
      {d.feature === 'fne' && d.values['fneAction'] !== 'CREATE' && <label className="grid gap-2 my-4">{L('Facture de cette entreprise')}<select className="c5-input min-w-0 w-full" value={invoiceId} disabled={busy} onChange={e => setInvoiceId(e.target.value)}><option value="">{L('Choisir une facture')}</option>{d.invoices?.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
      {d.feature === 'changes' && d.role !== 'OWNER' && <fieldset className="grid gap-2 my-4"><legend>{L('Procuration ou mandat officiel')}</legend><label>{L('Nom du dirigeant')}<input className="c5-input w-full" value={mandatorName} disabled={busy} onChange={e => setMandatorName(e.target.value)} maxLength={160} /></label><select className="c5-input w-full" aria-label={L('Pièce du mandat')} value={mandateId} disabled={busy} onChange={e => setMandateId(e.target.value)}><option value="">{L('Choisir une pièce')}</option>{d.documents?.map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></fieldset>}
      {d.feature === 'payments' && <p>{d.values['product'] === 'UPGRADE' ? L('Le supplément sera calculé selon les jours payés restants.') : d.values['product'] === 'FORMALISATION' ? L('Honoraires selon la forme de ton entreprise, hors frais officiels. Le montant exact s’affiche avant de payer.') : localTariff(d.country, PAYABLE[d.values['product'] as 'FORMALISATION' | 'TPE' | 'PME']?.amount ?? 0, currentAppLang(), rates)}</p>}
      {needsSensitiveConsent(d) && <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={sensitiveConfirmed} disabled={busy} onChange={e => setSensitiveConfirmed(e.target.checked)} /><span>{L(d.feature === 'products' ? 'Je demande la publication de ce produit ou service sur mon profil.' : d.feature === 'registration' ? 'Je demande la vérification du certificat et de ma qualité. Je ne valide pas moi-même l’immatriculation.' : d.feature === 'record-action' ? 'Je confirme ce changement de statut. Aucune opération officielle n’est déclarée par cette confirmation.' : d.feature === 'experts' ? 'Je demande l’annulation du rendez-vous sélectionné.' : d.feature === 'changes' ? 'Je confirme être le dirigeant ou agir sur mandat officiel et je confie la préparation de cette modification à Legalis Africa.' : d.feature === 'dossiers' ? 'Je confirme les informations et confie explicitement mon dossier à Legalis Africa pour contrôle.' : d.feature === 'fne' ? 'Je demande explicitement l’envoi de cette facture à la DGI. Cet envoi utilise la clé de mon entreprise.' : 'Je confirme cette offre et souhaite ouvrir le paiement sécurisé. Aucun paiement n’est confirmé par WhatsApp.')}</span></label>}
      {d.feature === 'documents' && d.values['documentAction'] === 'UPLOAD' && <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={acceptUnscanned} disabled={busy} onChange={e => setAcceptUnscanned(e.target.checked)} /><span>{L('Si l’antivirus ne peut pas confirmer cette pièce saine, je confirme connaître son origine et demande son ajout. Une pièce dangereuse ou suspecte reste bloquée.')}</span></label>}
      <label className="flex items-start gap-2 my-4"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} /><span>{L(d.feature === 'overview' ? 'Je demande cette consultation dans mon espace sécurisé.' : 'Je confirme l’exactitude de ces réponses et demande leur enregistrement.')}</span></label>
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy || !confirmed || (needsSensitiveConsent(d) && !sensitiveConfirmed) || (needsRecord(d) && !recordId) || ((['ledger', 'tax-profile', 'registration'].includes(d.feature) || (d.feature === 'documents' && d.values['documentAction'] === 'SIGN')) && !documentId) || (d.feature === 'registration' && d.values['relation'] !== 'DIRIGEANT' && !mandateId) || (d.feature === 'fne' && d.values['fneAction'] !== 'CREATE' && !invoiceId) || (d.feature === 'changes' && d.role !== 'OWNER' && (!mandateId || !mandatorName.trim()))} onClick={() => void save(d)}><Check size={16} />{busy ? L('Enregistrement…') : L(d.feature === 'overview' ? 'Consulter dans mon espace sécurisé' : d.feature === 'payments' ? 'Ouvrir le paiement sécurisé' : d.feature === 'fne' && d.values['fneAction'] === 'SEND' ? 'Envoyer à la DGI' : d.feature === 'fne' && d.values['fneAction'] === 'STATUS' ? 'Voir le résultat FNE' : d.feature === 'documents' && d.values['documentAction'] === 'SIGN' ? 'Préparer ma signature' : 'Enregistrer cette démarche')}</Button><Button type="button" variant="outline" disabled={busy} onClick={async () => { setBusy(true); try { await request(`/v2/wa-drafts/${d.id}/dismiss`, { method: 'POST', body: JSON.stringify({ confirmed: true }) }); setDrafts([]); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(false); } }}>{L('Fermer cette saisie')}</Button></div>
    </div>)}
    {quoteFor && <QuoteCard businessId={quoteFor.businessId} country={quoteFor.country} />}
    <SignatureDialog {...(signature?.businessId ? { businessId: signature.businessId } : {})} document={signature?.document ?? null} defaultName={signature?.defaultName ?? ''} onClose={() => setSignature(null)} onSigned={() => { setSignature(null); setMessage(L('Document signé. La version signée est conservée dans le coffre.')); const d = drafts[0]; if (d) void request(`/v2/wa-drafts/${d.id}/dismiss`, { method: 'POST', body: JSON.stringify({ confirmed: true }) }).then(() => setDrafts([])).catch(e => setError(e instanceof Error ? e.message : L('Ferme cette saisie après avoir vérifié le document signé.'))); }} />
  </section>;
}