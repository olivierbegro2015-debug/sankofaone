import { useId } from 'react';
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
export function FneCard({ item, businessName }: { item: RecordItem; businessName: string }) {
  const data = item.data as Values;
  const { ready, checks } = fneReadiness(data);
  const reference = String(data['reference'] ?? item.id);
  const download = () => {
    const body = JSON.stringify({ format: 'DGI FNE — POST /external/invoices/sign', source: FNE_SOURCE.apiGuide, preparedBy: 'Sankofa One', business: businessName, invoice: toFnePayload(data, reference) }, null, 2);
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
    <small>{L('Envoi direct depuis Sankofa One : possible seulement après l’accord de la DGI pour ton entreprise.')}</small>
  </div>;
}
