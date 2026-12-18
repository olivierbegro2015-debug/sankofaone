import { useEffect, useId, useState } from 'react';
import './informalPathTerms';
import { request } from './api';
import { CheckCircle2, Circle, Download, ExternalLink, ReceiptText } from 'lucide-react';
import { L } from './appI18n';
import { FNE_PAYMENT_METHODS, FNE_SOURCE, FNE_TEMPLATES, FNE_VAT_TYPES, fneReadiness, toFnePayload } from './eInvoice';
import type { RecordItem } from './types';

type Values = Record<string, string | number | boolean>;

/** Optional FNE section of the invoice form (Côte d'Ivoire), kept collapsed until needed. */
export function FneFields({ values, set, disabled }: { values: Values; set: (key: string, value: string) => void; disabled: boolean }) {
  const id = useId();
  const sel = (key: string, label: string, options: Record<string, string>) => <label className="one-r-field" htmlFor={`${id}-${key}`}><span>{L(label)}</span><select id={`${id}-${key}`} value={String(values[key] ?? '')} onChange={e => set(key, e.target.value)} disabled={disabled}><option value="">{L('Choisir…')}</option>{Object.entries(options).map(([v, t]) => <option key={v} value={v}>{L(t)}</option>)}</select></label>;
  const txt = (key: string, label: string, o: { type?: string; placeholder?: string; pattern?: string } = {}) => <label className="one-r-field" htmlFor={`${id}-${key}`}><span>{L(label)}</span><input id={`${id}-${key}`} type={o.type ?? 'text'} value={String(values[key] ?? '')} onChange={e => set(key, key === 'fneClientNcc' ? e.target.value.toUpperCase().replace(/\s/g, '') : e.target.value)} placeholder={o.placeholder} pattern={o.pattern} maxLength={80} disabled={disabled} /></label>;
  const ready = fneReadiness(values).ready;
  return <details className="one-r-full one-fne-fields" open={!!values['fneTemplate']}>
    <summary><ReceiptText size={17} /> {L('Facture électronique normalisée (FNE)')}{ready && <span className="one-fne-ok"><CheckCircle2 size={14} /> {L('Prête')}</span>}</summary>
    <div className="one-r-form-grid">
      {sel('fneTemplate', 'Type de client', FNE_TEMPLATES)}
      {values['fneTemplate'] === 'B2B' && txt('fneClientNcc', 'NCC du client', { placeholder: '1234567A', pattern: '[0-9]{7}[A-Z]' })}
      {sel('fnePaymentMethod', 'Moyen de paiement', FNE_PAYMENT_METHODS)}
      {sel('fneVatType', 'Type de TVA', FNE_VAT_TYPES)}
      {txt('fnePointOfSale', 'Point de vente', { placeholder: L('Ex. Boutique Cocody') })}
      {txt('fneEstablishment', 'Établissement', { placeholder: L('Ex. Siège') })}
      {txt('fneUnit', 'Unité', { placeholder: L('Ex. pièce, heure, kg') })}
      {txt('fneClientPhone', 'Téléphone du client', { type: 'tel' })}
      {txt('fneClientEmail', 'E-mail du client', { type: 'email' })}
    </div>
  </details>;
}

/** FNE readiness and export of a saved invoice. */
export function FneCard({ item, businessName, businessId, isOwner }: { item: RecordItem; businessName: string; businessId: string; isOwner: boolean }) {
  const data = item.data as Values;
  const { ready, checks } = fneReadiness(data);
  const reference = String(data['reference'] ?? item.id);
  const download = () => {
    const body = JSON.stringify({ format: 'DGI FNE — POST /external/invoices/sign', source: FNE_SOURCE.apiGuide, preparedBy: 'SANKOFA ONE', business: businessName, invoice: toFnePayload(data, reference) }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `FNE-${reference}.json`; a.click(); URL.revokeObjectURL(url);
  };
  return <div className="one-fne-card">
    <strong><ReceiptText size={17} /> {L('Facture électronique normalisée (FNE)')}</strong>
    <ul>{checks.map(c => <li key={c.key} className={c.ok ? 'ok' : ''}>{c.ok ? <CheckCircle2 size={15} /> : <Circle size={15} />}{L(c.label)}</li>)}</ul>
    <p>{ready ? L('Ta facture est complète pour la FNE. Émets-la sur la plateforme de la DGI : elle te donne le numéro officiel et le sticker QR. Sans eux, la facture n’est pas valable.') : L('Complète les points manquants avec « Modifier » pour préparer ta facture FNE.')}</p>
    <div className="one-fne-actions">
      <button type="button" className="one-r-btn one-r-small" disabled={!ready} onClick={download}><Download size={15} />{L('Télécharger le fichier FNE')}</button>
      <a className="one-r-btn one-r-small" href={FNE_SOURCE.portal} target="_blank" rel="noreferrer"><ExternalLink size={15} />{L('Ouvrir la plateforme FNE de la DGI')}</a>
    </div>
    <FneDirect item={item} businessId={businessId} isOwner={isOwner} ready={ready} />
  </div>;
}

type Sub = { record_id: string; status: string; fne_reference: string | null; verification_url: string | null; error_message: string | null };
type Status = { configured: boolean; apiUrl: string | null; keyHint: string | null; submissions: Sub[] };

/** Direct sending to the FNE with the company's own DGI key (owner only); the number and QR link come only from the FNE reply. */
function FneDirect({ item, businessId, isOwner, ready }: { item: RecordItem; businessId: string; isOwner: boolean; ready: boolean }) {
  const id = useId();
  const [st, setSt] = useState<Status | null>(null);
  const [edit, setEdit] = useState(false);
  const [apiUrl, setApiUrl] = useState(''); const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const base = `/v2/businesses/${businessId}/fne`;
  useEffect(() => { request<Status>(base).then(setSt).catch(e => setMsg(e instanceof Error ? e.message : '')); }, [base]);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setMsg(''); try { await fn(); setSt(await request<Status>(base)); } catch (e) { setMsg(e instanceof Error ? e.message : L('Erreur.')); } finally { setBusy(false); } };
  if (!st) return msg ? <small>{msg}</small> : null;
  const signed = st.submissions.find(s => s.record_id === item.id && s.status === 'SIGNED');
  if (signed) return <div className="one-fne-signed"><CheckCircle2 size={16} /> {L('Certifiée par la FNE')} · <strong>{signed.fne_reference}</strong>{signed.verification_url && <> · <a href={signed.verification_url} target="_blank" rel="noreferrer">{L('Voir le QR de vérification')}</a></>}</div>;
  // Latest answer first: a refusal is shown on the invoice itself, with the reason given by the tax platform.
  const refused = st.submissions.find(s => s.record_id === item.id);
  return <div className="one-fne-direct">
    {refused && refused.status !== 'SIGNED' && <p className="one-fne-refused" role="status"><strong>{L('Certification non obtenue')}</strong> — {refused.error_message ? L(refused.error_message) : L('Statut à vérifier')}</p>}
    {st.configured && !edit
      ? <>
          <button type="button" className="one-r-btn one-r-small" disabled={!ready || !isOwner || busy} onClick={() => run(() => request(`${base}/invoices/${item.id}`, { method: 'POST', body: '{}' }))}><ReceiptText size={15} />{busy ? L('Envoi…') : L('Envoyer à la FNE')}</button>
          {isOwner && <button type="button" className="one-r-link" onClick={() => setEdit(true)}>{L('Changer la clé FNE')} ({st.keyHint})</button>}
        </>
      : isOwner
        ? <form onSubmit={e => { e.preventDefault(); void run(async () => { await request(`${base}/credentials`, { method: 'PUT', body: JSON.stringify({ apiUrl, apiKey }) }); setApiKey(''); setEdit(false); }); }}>
            <strong>{L('Ta clé FNE')}</strong>
            <small>{L('Copie l’adresse et la clé API depuis ton espace sur la plateforme FNE de la DGI. Elles restent chiffrées et ne sont jamais réaffichées.')}</small>
            <label className="one-r-field" htmlFor={`${id}-u`}><span>{L('Adresse de l’API FNE')}</span><input id={`${id}-u`} type="url" required value={apiUrl} onChange={e => setApiUrl(e.target.value)} placeholder="https://….dgi.gouv.ci/ws" /></label>
            <label className="one-r-field" htmlFor={`${id}-k`}><span>{L('Clé API FNE')}</span><input id={`${id}-k`} type="password" autoComplete="off" required value={apiKey} onChange={e => setApiKey(e.target.value)} /></label>
            <button type="submit" className="one-r-btn one-r-small" disabled={busy}>{L('Enregistrer la clé')}</button>
            {edit && <button type="button" className="one-r-link" onClick={() => setEdit(false)}>{L('Annuler')}</button>}
          </form>
        : <small>{L('Le dirigeant doit ajouter la clé FNE de l’entreprise pour l’envoi direct.')}</small>}
    {msg && <p role="alert">{msg}</p>}
  </div>;
}
