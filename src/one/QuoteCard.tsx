// Devis d'une entreprise (associations, OSC, SCI, formes sans prix) : demander, lire, accepter et payer.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { L, appLocale, currentAppLang } from './appI18n';
import { usePriceFmt } from './usePriceFmt';
import { chargeNotice } from './countryPresentation';
import { getBusinessQuotes, payQuote, requestBusinessQuote } from './quotes.functions';
import './quoteTerms';

type Data = Awaited<ReturnType<typeof getBusinessQuotes>>;

export function QuoteCard({ businessId, country }: { businessId: string; country: string }) {
  const load = useServerFn(getBusinessQuotes);
  const ask = useServerFn(requestBusinessQuote);
  const pay = useServerFn(payQuote);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  // Hors zone FCFA, le montant est montré dans la monnaie du pays ; la confirmation dit le montant demandé en FCFA.
  const { fmt: money, rates } = usePriceFmt(country);
  const requestId = useRef<string>('');
  const refresh = useCallback(() => load({ data: { businessId } }).then(d => setData(d)).catch(e => setError((e as Error).message)), [load, businessId]);
  useEffect(() => { void refresh(); }, [refresh]);
  if (!data) return error ? <p className="one-r-error" role="alert">{L(error)}</p> : null;
  if (!data.required && !data.quotes.length) return null;
  const day = (d: string) => new Date(d).toLocaleDateString(appLocale());
  const open = data.quotes.find(q => q.status === 'REQUESTED' || q.status === 'QUOTED' && !q.expired);
  const selected = data.categories.find(c => c.value === category) ?? data.categories[0];
  const floor = selected?.floor ?? data.floor;
  const send = async () => {
    setBusy(true); setError('');
    if (!requestId.current) requestId.current = crypto.randomUUID();
    try {
      const r = await ask({ data: { businessId, requestId: requestId.current, ...(selected ? { category: selected.value } : {}), ...(note.trim() ? { note: note.trim() } : {}) } });
      if (r.ok) { requestId.current = ''; setNote(''); await refresh(); } else setError(r.message);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const accept = async (quoteId: string, version: number, amount: number) => {
    const notice = chargeNotice(country, amount, currentAppLang(), rates);
    if (notice && !window.confirm(notice)) return;
    setBusy(true); setError('');
    try { const r = await pay({ data: { quoteId, version } }); if (r.ok) window.location.assign(r.url); else { setError(r.message); await refresh(); } }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <section className="c5-panel" aria-labelledby="quote-card-title">
    <h2 className="c5-panel-title" id="quote-card-title">{L('Ton devis')}</h2>
    {data.required && <p className="c5-note">{L('Ce type d’organisation se paie sur devis : l’équipe vérifie ton dossier, puis tu acceptes le montant avant de payer.')}</p>}
    {data.quotes.map(q => <article key={q.id} className="c5-rows">
      <div className="c5-row"><span>{L('Référence')} {q.reference}<small>{q.status === 'REQUESTED' ? L('Demande reçue : l’équipe prépare ton devis.') : q.status === 'REJECTED' ? `${L('Devis refusé')} · ${q.scope ?? ''}` : q.expired ? L('Devis expiré : demande-en un nouveau.') : q.validUntil ? `${L('Valable jusqu’au')} ${day(q.validUntil)}` : ''}</small></span>
        <span className="c5-badge">{q.amount !== null && q.status === 'QUOTED' ? money(q.amount) : q.floor > 0 ? `${L('À partir de')} ${money(q.floor)}` : L('Sur devis')}</span></div>
      {q.status === 'QUOTED' && q.scope && <p className="c5-note">{q.scope} · {L('Hors frais officiels, capital et déplacements.')}</p>}
      {q.payment === 'PAID' ? <p className="c5-note ok">{L('Honoraires payés.')}</p>
        : q.payment === 'PENDING' ? <><p className="c5-note">{L('Paiement en attente de confirmation. Ne repaie pas.')}</p>
          {q.amount !== null && <div className="c5-actions"><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void accept(q.id, q.version, q.amount!)}>{L('Reprendre mon paiement')}</button></div>}</>
        : q.status === 'QUOTED' && !q.expired && q.amount !== null && <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void accept(q.id, q.version, q.amount!)}>{busy && <Loader2 size={16} className="spin" />}{L('J’accepte le devis et je paie')} {money(q.amount)}</button></div>}
    </article>)}
    {data.required && !open && !data.quotes.some(q => q.payment === 'PAID' || q.payment === 'PENDING') && <div className="c5-rows">
      {data.categories.length > 0 && <label className="c5-field">{L('Type d’organisation')}<select value={selected?.value ?? ''} onChange={e => setCategory(e.target.value)}>{data.categories.map(c => <option key={c.value} value={c.value}>{L(c.label)}</option>)}</select></label>}
      <p><strong>{floor > 0 ? `${L('À partir de')} ${money(floor)}` : L('Sur devis')}</strong></p>
      <label className="c5-field">{L('Précise ton projet (facultatif)')}<textarea value={note} maxLength={1000} onChange={e => setNote(e.target.value)} /></label>
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void send()}>{busy && <Loader2 size={16} className="spin" />}{L('Demander mon devis')}</button></div>
    </div>}
    {error && <p className="one-r-error" role="alert">{L(error)}</p>}
  </section>;
}
