// Back-office : devis demandés (pays de l'administrateur) ; montant au moins égal au minimum protégé, valable 15 jours.
import { useCallback, useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { L, appLocale } from './appI18n';
import { decideQuote, listAdminQuotes } from './quotes.functions';

type Item = Awaited<ReturnType<typeof listAdminQuotes>>[number];
const KIND: Record<string, string> = { OSC: 'Association / OSC', FORM: 'Forme sans prix', GROUP: 'Groupe', INSTITUTION: 'Institution' };
const STATUS: Record<string, string> = { REQUESTED: 'À chiffrer', QUOTED: 'Devis envoyé', REJECTED: 'Refusé', CANCELLED: 'Annulé' };
const DETAIL: Record<string, string> = { note: 'Note', companies: 'Sociétés', users: 'Accès', sites: 'Sites', beneficiaries: 'Bénéficiaires', perimeter: 'Périmètre', payer: 'Payeur' };

function Row({ q, onDone }: { q: Item; onDone: () => Promise<unknown> }) {
  const decide = useServerFn(decideQuote);
  const [amount, setAmount] = useState('');
  const [scope, setScope] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const payable = q.kind === 'OSC' || q.kind === 'FORM';
  const run = async (action: 'quote' | 'reject') => {
    setBusy(true); setError('');
    try {
      const data = action === 'quote' ? { action, quoteId: q.id, version: q.version, amount: Number(amount), scope } : { action, quoteId: q.id, version: q.version, scope };
      const r = await decide({ data });
      if (r.ok) { setAmount(''); setScope(''); await onDone(); } else setError(r.message);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const money = (n: number) => `${n.toLocaleString(appLocale())} FCFA`;
  return <details className="cc-card">
    <summary className="c5-row"><span><b>{q.business ?? q.contactName ?? q.reference}</b> · {L(KIND[q.kind] ?? q.kind)}<small>{q.reference} · {q.country} · {L(STATUS[q.status] ?? q.status)}{q.expired ? ` · ${L('expiré')}` : ''}{q.payment === 'PAID' ? ` · ${L('payé')}` : ''}</small></span></summary>
    {q.legalForm && <p className="c5-note">{L('Forme')} : {q.legalForm}{q.category ? ` · ${q.category}` : ''}</p>}
    {q.contact && <p className="c5-note">{q.contactName} · {q.contact}</p>}
    {q.details.map(([k, v]) => <p key={k} className="c5-note">{L(DETAIL[k] ?? k)} : {v}</p>)}
    {q.floor > 0 && <p className="c5-note">{L('Minimum protégé')} : {money(q.floor)}</p>}
    {q.youthCard && <p className="cc-next">{L('Carte Jeunes vérifiée : décide de la remise, sans descendre sous le minimum.')}</p>}
    {q.amount !== null && <p className="c5-note">{L('Montant du devis')} : {money(q.amount)} · {L('version')} {q.version}{q.validUntil ? ` · ${L('valable jusqu’au')} ${new Date(q.validUntil).toLocaleDateString(appLocale())}` : ''}</p>}
    {q.payment !== 'PAID' && q.payment !== 'PENDING' && q.status !== 'CANCELLED' && <div className="cc-step">
      <label className="cc-field">{L('Honoraires (FCFA, hors frais officiels)')}<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="cc-field">{L('Ce qui est compris et exclu')}<textarea value={scope} maxLength={2000} onChange={e => setScope(e.target.value)} /></label>
      {!payable && <p className="c5-note">{L('Groupe et Institution : le devis se règle par contrat, pas en ligne.')}</p>}
      <div className="c5-actions">
        <button type="button" className="c5-btn small" disabled={busy || !amount || scope.trim().length < 5} onClick={() => void run('quote')}>{L('Envoyer le devis')}</button>
        <button type="button" className="c5-btn secondary small" disabled={busy || scope.trim().length < 5} onClick={() => void run('reject')}>{L('Refuser')}</button>
      </div>
    </div>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </details>;
}

export function AdminQuotes() {
  const list = useServerFn(listAdminQuotes);
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => list().then(r => { setItems(r); setError(''); }).catch(e => setError((e as Error).message)), [list]);
  useEffect(() => { void load(); }, [load]);
  return <section className="c5-panel">
    <h2 className="c5-panel-title">{L('Devis')}</h2>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {items && !items.length && <p className="c5-note">{L('Aucune demande de devis pour le moment.')}</p>}
    {items?.map(q => <Row key={q.id} q={q} onDone={load} />)}
  </section>;
}
