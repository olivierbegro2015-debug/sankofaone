// Lot C1 : modifications d'entreprise côté équipe (pays de l'administrateur) : devis avec frais du tribunal, dépôt, preuve vérifiée.
import { useCallback, useEffect, useState } from 'react';
import { PenLine } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { QuoteLines, shown } from './CorporateChanges';
import { ActTemplatesReview } from './ActTemplatesReview';
import type { QuoteLine } from './corporateChange';
import './corporate.css';

type Item = { id: string; businessId: string; businessName: string; country: string; label: string; status: string; statusLabel: string; revision: number; summary: [string, string][]; documentsNeeded: string[]; createdAt: string; quote: { lines: QuoteLine[] }; registryFeeReference: string | null; paymentStatus: string | null; paid: boolean; decisionDocumentId: string | null; filingReference: string | null; closedReason: string | null; actsDocumentIds: string[]; actsBasis: string | null; requesterRole: 'OWNER' | 'MANDATARY'; mandateDocumentId: string | null; mandatorName: string | null; mandateChecked: boolean; templateValidated?: boolean; complex?: boolean };
type Template = { country: string; type: string; label: string; validated: boolean; last: { decision: string; reviewerName: string; comment: string; createdAt: string } | null };
type Doc = { id: string; name: string; createdAt: string };
const day = (d: string) => new Date(d).toLocaleDateString(appLocale());

function Row({ item, onDone }: { item: Item; onDone: () => Promise<void> }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string, v: string) => setF(x => ({ ...x, [k]: v }));
  const loadDocs = () => { if (!docs) void request<{ documents: Doc[] }>(`/v2/admin/changes/${item.id}`, { fresh: true }).then(r => setDocs(r.documents)).catch(e => setError((e as Error).message)); };
  const post = async (path: string, body: Record<string, unknown>) => {
    setBusy(true); setError('');
    try { await request(`/v2/admin/changes/${item.id}/${path}`, { method: 'POST', body: JSON.stringify({ ...body, revision: item.revision }) }); setF({}); setOk(false); await onDone(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const docSelect = (k: string, label: string) => <select aria-label={L(label)} value={f[k] ?? ''} onFocus={loadDocs} onChange={e => set(k, e.target.value)}><option value="">{L(label)}</option>{(docs ?? []).map(d => <option key={d.id} value={d.id}>{d.name} · {day(d.createdAt)}</option>)}</select>;
  const closed = ['APPLIED', 'CANCELLED', 'REJECTED'].includes(item.status);
  return <details className="cc-card" onToggle={e => { if ((e.target as HTMLDetailsElement).open) loadDocs(); }}>
    <summary className="c5-row"><span><b>{item.businessName}</b> · {L(item.label)}<small>{item.country} · {day(item.createdAt)} · {L(item.statusLabel)}{item.paid ? ` · ${L('honoraires payés')}` : item.paymentStatus === 'PENDING' ? ` · ${L('paiement en attente')}` : ''}</small></span></summary>
    <div className="cc-summary">{item.summary.map(([k, v]) => <div key={k} className="c5-row"><span>{L(k)}<small>{shown(v)}</small></span></div>)}</div>
    <p className="c5-note">{L('Pièces pour le dépôt')} : {item.documentsNeeded.map(d => L(d)).join(' · ')}</p>
    <QuoteLines lines={item.quote.lines} />
    {item.registryFeeReference && <p className="c5-note">{L('Ordre de recette')} : {item.registryFeeReference}</p>}
    {item.requesterRole === 'MANDATARY' && <p className="c5-note">{L('Demande d’un mandataire pour')} {item.mandatorName} · {L(item.mandateChecked ? 'mandat vérifié' : 'mandat à vérifier')}{item.mandateDocumentId ? ` · ${(docs ?? []).find(d => d.id === item.mandateDocumentId)?.name ?? L('pièce dans le coffre')}` : ''}</p>}
    {item.templateValidated === false && <p className="c5-note">{L('Modèle d’actes pas encore validé par un juriste local : aucun acte ne sera produit.')}</p>}
    {item.actsDocumentIds.length > 0 && <p className="c5-note">{L('Actes en projet produits')} : {item.actsDocumentIds.length / 2} {L('(PDF + Word)')} · {item.actsBasis}</p>}
    {item.status === 'QUOTED' && item.paid && !item.actsDocumentIds.length && <div className="c5-actions"><button className="c5-btn small" disabled={busy} onClick={() => void post('acts', {})}>{L('Préparer les actes')}</button></div>}
    {item.filingReference && <p className="c5-note">{L('Dépôt')} : {item.filingReference}</p>}
    {item.closedReason && <p className="c5-note">{item.closedReason}</p>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {item.status === 'SUBMITTED' && <div className="cc-step">
      {item.complex && <label className="cc-field">{L('Honoraires Sankofa (FCFA, au moins 50 000)')}<input inputMode="numeric" value={f['sankofa'] ?? ''} onChange={e => set('sankofa', e.target.value.replace(/\D/g, ''))} /></label>}
      <label className="cc-field">{L('Frais du tribunal (FCFA, montant de l’ordre de recette)')}<input inputMode="numeric" value={f['fee'] ?? ''} onChange={e => set('fee', e.target.value.replace(/\D/g, ''))} /></label>
      <label className="cc-field">{L('Référence de l’ordre de recette')}<input value={f['ref'] ?? ''} onChange={e => set('ref', e.target.value)} /></label>
      {docSelect('doc', 'Ordre de recette dans le coffre (facultatif)')}
      <label className="cc-consent"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> {L('Le montant vient de l’ordre de recette officiel du tribunal.')}</label>
      {item.requesterRole === 'MANDATARY' && <label className="cc-consent"><input type="checkbox" checked={f['mandate'] === 'yes'} onChange={e => set('mandate', e.target.checked ? 'yes' : '')} /> {L('J’ai vérifié la procuration ou le mandat officiel (pouvoirs, signature, date).')}</label>}
      <div className="c5-actions"><button className="c5-btn small" disabled={busy || !ok || !f['fee'] || !f['ref'] || (item.complex && Number(f['sankofa'] ?? 0) < 50000) || (item.requesterRole === 'MANDATARY' && f['mandate'] !== 'yes')} onClick={() => void post('quote', { registryFee: Number(f['fee']), ...(item.complex ? { sankofaFee: Number(f['sankofa']) } : {}), reference: f['ref'], ...(f['doc'] ? { documentId: f['doc'] } : {}), fromOfficialOrder: ok, mandateChecked: f['mandate'] === 'yes' })}>{L('Envoyer le devis')}</button></div>
    </div>}
    {item.status === 'SIGNED' && <div className="cc-step">
      {!item.paid && <p className="c5-note">{L('Honoraires Sankofa pas encore payés : aucun dépôt avant la confirmation du paiement.')}</p>}
      <label className="cc-field">{L('Référence du dépôt au tribunal')}<input value={f['filing'] ?? ''} onChange={e => set('filing', e.target.value)} /></label>
      <div className="c5-actions"><button className="c5-btn small" disabled={busy || !item.paid || !f['filing']} onClick={() => void post('file', { filingReference: f['filing'] })}>{L('Noter le dépôt')}</button></div>
    </div>}
    {item.status === 'FILED' && <div className="cc-step">
      {docSelect('proof', 'Nouvel extrait RCCM officiel (dans le coffre)')}
      {item.country === 'CI' && item.label === 'Réduire le capital' && <>
        <label className="cc-field">{L('Date de publication effective de l’annonce légale')}<input type="date" value={f['publication'] ?? ''} onChange={e => set('publication', e.target.value)} /></label>
        {docSelect('publicationProof', 'Justificatif de publication (dans le coffre)')}
        <label className="cc-consent"><input type="checkbox" checked={f['opposition'] === 'yes'} onChange={e => set('opposition', e.target.checked ? 'yes' : '')} />{L('J’ai vérifié l’absence d’opposition ou son règlement.')}</label>
      </>}
      <label className="cc-field">{L('Note de vérification')}<input value={f['note'] ?? ''} onChange={e => set('note', e.target.value)} placeholder={L('Ex. : vérifié sur l’original, cachet et numéro conformes')} /></label>
      <label className="cc-consent"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> {L('J’ai vérifié l’authenticité de cet extrait officiel.')}</label>
      <div className="c5-actions"><button className="c5-btn small" disabled={busy || !ok || !f['proof'] || !f['note']} onClick={() => void post('apply', { proofDocumentId: f['proof'], note: f['note'], authenticityChecked: ok, publicationDate: f['publication'], publicationDocumentId: f['publicationProof'], oppositionSatisfied: f['opposition'] === 'yes' })}>{L('Mettre la fiche à jour')}</button></div>
    </div>}
    {!closed && <div className="c5-actions"><input aria-label={L('Motif du refus')} placeholder={L('Motif du refus')} value={f['reason'] ?? ''} onChange={e => set('reason', e.target.value)} /><button className="c5-btn secondary small" disabled={busy || !f['reason']} onClick={() => void post('reject', { reason: f['reason'] })}>{L('Refuser')}</button></div>}
  </details>;
}

export function AdminChanges() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => request<{ items: Item[]; templates?: Template[] }>('/v2/admin/changes', { fresh: true }).then(r => { setItems(r.items); setTemplates(r.templates ?? []); setError(''); }).catch(e => setError((e as Error).message)), []);
  useEffect(() => { void load(); }, [load]);
  const reloadTemplates = useCallback(() => { void request<{ templates?: Template[] }>('/v2/admin/changes', { fresh: true }).then(r => setTemplates(r.templates ?? [])).catch(e => setError((e as Error).message)); }, []);
  return <section className="c5-panel cc" aria-labelledby="ac-title">
    <h2 className="c5-panel-title" id="ac-title"><PenLine size={18} /> {L('Modifications d’entreprise')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {/* Juriste local de Legalis Africa : l'administrateur valide lui-même les modèles de ses pays (la base contrôle son périmètre). */}
    <details className="c5-advanced" open={templates.some(t => !t.validated)}><summary>{L('Modèles d’actes : validation par le juriste local de Legalis Africa')} ({templates.filter(t => t.validated).length}/{templates.length})</summary>
      <ActTemplatesReview endpoint="/v2/admin/changes/templates" onChange={reloadTemplates} />
    </details>
    {items && !items.length && <p className="c5-note">{L('Aucune demande pour le moment.')}</p>}
    {(items ?? []).map(i => <Row key={`${i.id}-${i.revision}`} item={i} onDone={load} />)}
  </section>;
}
