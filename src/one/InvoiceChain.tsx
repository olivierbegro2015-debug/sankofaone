// Devis → facture → carnet, dans le détail d'un devis ou d'une facture (règles : salesChain.ts, appliquées par le serveur).
import { StockSaleFields } from './StockSaleFields';
import type { StockArticle } from './carnetStock';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpenCheck, Check } from 'lucide-react';
import { request } from './api';
import { L, appLocale, wholeNumber } from './appI18n';
import { isQuote, quoteConverted, quoteExpired } from './salesChain';
import type { Business, RecordItem } from './types';
import './salesChainTerms';
import './carnetTerms';
import { wholeAmount } from './wholeAmount';

type Link = { stock?: StockArticle[]; stockWarning?: boolean; stockAfter?: number | null; linked: boolean; opDate: string | null; cancelledBefore: boolean; amount: number; canLink: boolean };
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
const today = () => new Date().toLocaleDateString('en-CA');

export function QuoteActions({ business, item, records, onRefresh }: { business: Business; item: RecordItem; records: readonly RecordItem[]; onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!isQuote(item.data)) return null;
  // Devis marqué mais facture jamais écrite (coupure) : on propose de reprendre, avec le même numéro réservé.
  const interrupted = quoteConverted(item.data) && !records.some(r => r.id === item.data['convertedTo']);
  if (quoteConverted(item.data) && !interrupted) return <p className="one-r-success" role="status" data-testid="quote-converted"><Check size={16} /> {L('Devis accepté et transformé en facture')} {String(item.data['convertedReference'] ?? '')}. {L('Retrouve-la dans la liste : elle reste un brouillon jusqu’à ce que tu la soumettes.')}</p>;
  const convert = async () => {
    if (!window.confirm(L('Ton client a accepté ce devis ? Une facture brouillon sera créée avec les mêmes montants. Le devis ne pourra plus être modifié ni transformé une seconde fois.'))) return;
    setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/invoices/${item.id}/convert`, { method: 'POST', body: '{}' }); onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); }
    finally { setBusy(false); }
  };
  return <div className="one-r-actions" data-testid="quote-actions">
    {interrupted && <p className="one-r-note" role="status">{L('La création de la facture s’est interrompue. Reprends-la : aucune seconde facture ne sera créée.')}</p>}
    {quoteExpired(item.data, today()) && <p className="one-r-note" role="status">{L('La date de validité de ce devis est dépassée. Vérifie le prix avec ton client avant de le transformer.')}</p>}
    <button type="button" className="one-r-btn one-r-primary" disabled={busy} onClick={() => void convert()}><ArrowRight size={15} />{busy ? L('Création…') : interrupted ? L('Reprendre la conversion') : L('Transformer en facture')}</button>
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </div>;
}

export function InvoiceCarnet({ business, item }: { business: Business; item: RecordItem }) {
  const [link, setLink] = useState<Link | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ stockId: '', stockQuantity: '', cash: '', mobile: '', bank: '', dueDate: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/v2/businesses/${business.id}/invoices/${item.id}/carnet`;
  const issued = (item.status === 'APPROVED' || item.status === 'PAID') && !isQuote(item.data) && typeof item.data['creditFor'] !== 'string';
  useEffect(() => { if (!issued) return; let live = true; request<Link>(base, { fresh: true }).then(l => { if (live) setLink(l); }).catch(() => undefined); return () => { live = false; }; }, [base, issued]);
  if (!issued || !link) return null;
  if (link.linked) return <p className="one-r-success" role="status" data-testid="invoice-in-carnet"><BookOpenCheck size={16} /> {L('Cette facture est dans ton carnet')}{link.opDate ? ` (${day(link.opDate)})` : ''}. {L('Elle n’y sera pas écrite une seconde fois.')} {link.stockWarning && L('Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.')}</p>;
  if (!link.canLink) return null;
  const typed = (key: 'cash' | 'mobile' | 'bank', raw: string) => {
    const v = wholeAmount(raw);
    if (v === null) setError(L('Écris le montant en chiffres, sans virgule.'));
    else { setError(''); setF({ ...f, [key]: v }); }
  };
  const got = Number(f.cash || 0) + Number(f.mobile || 0) + Number(f.bank || 0);
  const rest = link.amount - got;
  const send = async () => {
    setBusy(true); setError('');
    try { setLink(await request<Link>(base, { method: 'POST', body: JSON.stringify({ ...(f.stockId ? { stockId: f.stockId, stockQuantity: Number(f.stockQuantity) } : {}), received: { CASH: Number(f.cash || 0), MOBILE: Number(f.mobile || 0), BANK: Number(f.bank || 0) }, ...(rest > 0 && f.dueDate ? { dueDate: f.dueDate } : {}) }) })); setOpen(false); }
    catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); }
    finally { setBusy(false); }
  };
  return <div className="one-r-actions" data-testid="invoice-carnet">
    {!open ? <button type="button" className="one-r-btn" onClick={() => setOpen(true)}><BookOpenCheck size={15} />{L('Écrire cette facture dans mon carnet')}</button> : <form className="one-r-chain" onSubmit={e => { e.preventDefault(); void send(); }}>
      <StockSaleFields articles={link.stock ?? []} stockId={f.stockId} quantity={f.stockQuantity} onChange={(stockId, stockQuantity) => setF({ ...f, stockId, stockQuantity })} disabled={busy} />
      <p><strong>{L('Vente de')} {wholeNumber(link.amount)} FCFA</strong> · {L('Combien as-tu reçu maintenant ?')}</p>
      <label className="one-r-field"><span>{L('En espèces')}</span><input inputMode="numeric" value={f.cash} onChange={e => typed('cash', e.target.value)} /></label>
      <label className="one-r-field"><span>{L('Par Mobile Money')}</span><input inputMode="numeric" value={f.mobile} onChange={e => typed('mobile', e.target.value)} /></label>
      <label className="one-r-field"><span>{L('À la banque')}</span><input inputMode="numeric" value={f.bank} onChange={e => typed('bank', e.target.value)} /></label>
      <p aria-live="polite">{L('Reste à recevoir')} : <b>{wholeNumber(Math.max(0, rest))} FCFA</b>{rest < 0 && <> · <span className="one-r-overdue">{L('Tu ne peux pas avoir reçu plus que le montant de la vente.')}</span></>}</p>
      {rest > 0 && <label className="one-r-field"><span>{L('Quand doit-il te payer ? (facultatif)')}</span><input type="date" min={today()} value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} /></label>}
      {link.cancelledBefore && <p className="one-r-note">{L('Cette facture avait été écrite puis annulée dans le carnet : elle y sera écrite de nouveau.')}</p>}
      {error && <p className="one-r-error" role="alert">{error}</p>}
      <div className="one-r-actions"><button className="one-r-btn one-r-primary" disabled={busy || rest < 0}>{busy ? L('Enregistrement…') : L('Écrire dans le carnet')}</button><button type="button" className="one-r-btn" disabled={busy} onClick={() => setOpen(false)}>{L('Annuler')}</button></div>
    </form>}
  </div>;
}
