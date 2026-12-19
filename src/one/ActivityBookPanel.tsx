import { maskAmount, useHideAmounts } from './amountPrivacy';
import { AmountToggle } from './AmountToggle';
import './documentPhotoTerms';
import { setUnsaved } from './unsavedWork';
// Gérer · Livre privé d'activité (AUDCG art. 31) : recettes et dépenses dans l'ordre, corrections par ligne opposée.
import { useEffect, useState } from 'react';
import { BookOpen, Download, Undo2 } from 'lucide-react';
import { request } from './api';
import { reportLoadError } from './loadError';
import { L } from './appI18n';
import { ACTIVITY_BOOK_ENABLED, entryError, monthTotals, type CashEntry, type Nature, type Payment } from './activityBook';

type Book = { entries: CashEntry[]; totals: { resourcesCash: number; resourcesOther: number; uses: number; net: number }; currency: string };
const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = { operationDate: today(), nature: 'RESOURCE' as Nature, counterpart: '', amount: '', payment: 'CASH' as Payment, label: '' };

export function ActivityBookPanel({ businessId, country, isOwner }: { businessId: string; country: string; isOwner: boolean }) {
  const hide = useHideAmounts();
  const [book, setBook] = useState<Book | null>(null);
  const [blocked, setBlocked] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/v2/businesses/${businessId}/activity-book`;
  const load = () => request<Book>(base, { fresh: true }).then(b => { setBook(b); setBlocked(''); }).catch(e => { setBlocked(e instanceof Error ? e.message : ''); reportLoadError(e); });
  useEffect(() => { void load(); }, [businessId]);
  useEffect(() => { const key = `activity-book:${businessId}`; setUnsaved(key, Boolean(form.amount || form.counterpart || form.label)); return () => setUnsaved(key, false); }, [businessId, form.amount, form.counterpart, form.label]);
  if (!ACTIVITY_BOOK_ENABLED) return null;
  if (!book) return blocked ? <section className="c5-panel"><h2 className="c5-panel-title"><BookOpen size={18} aria-hidden /> {L('Livre privé d’activité')}</h2><p className="c5-note">{blocked}</p></section> : null;
  const cur = book.currency;
  const shownCurrency = cur === 'XOF' || cur === 'XAF' ? 'FCFA' : cur;
  const fmt = (n: number) => maskAmount(`${n.toLocaleString('fr-FR')} ${shownCurrency}`, hide, shownCurrency);
  const corrected = new Set(book.entries.map(e => e.correctsId).filter(Boolean));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...form, amount: Number(form.amount), currency: cur };
    const err = entryError({ ...body, id: '', recordedAt: '', author: '' }, country, today()); if (err) { setError(L(err)); return; }
    setBusy(true); setError('');
    try { await request(base, { method: 'POST', body: JSON.stringify(body) }); setForm({ ...EMPTY, operationDate: form.operationDate }); await load(); }
    catch (er) { setError(er instanceof Error ? er.message : L('Envoi impossible.')); } finally { setBusy(false); }
  }
  async function correct(x: CashEntry) {
    if (!confirm(L('Cette correction annulera l’effet du montant. L’original restera visible. Continuer ?'))) return;
    try { await request(`${base}/${x.id}/correct`, { method: 'POST', body: '{}' }); await load(); } catch (er) { setError(er instanceof Error ? er.message : L('Action impossible.')); }
  }
  async function download() {
    const ex = await request<unknown>(`${base}/export`, { fresh: true });
    const url = URL.createObjectURL(new Blob([JSON.stringify(ex, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `livre-activite-${today()}.json`; a.click(); URL.revokeObjectURL(url);
  }
  return <section className="c5-panel" aria-label={L('Livre privé d’activité')}>
    <h2 className="c5-panel-title"><BookOpen size={18} aria-hidden /> {L('Livre privé d’activité')}</h2>
    <p className="c5-note">{L('Note chaque jour l’argent reçu et l’argent dépensé. Ce n’est pas une comptabilité SYSCOHADA.')}</p>
    <AmountToggle />
    {(() => { const m = monthTotals(book.entries, today().slice(0, 7)); return <dl className="c5-chips-row" aria-label={L('Ce mois-ci')}>
      <div><dt>{L('Reçu ce mois-ci')}</dt><dd>{fmt(m.resourcesCash + m.resourcesOther)}</dd></div>
      <div><dt>{L('Dépensé ce mois-ci')}</dt><dd>{fmt(m.uses)}</dd></div>
      <div><dt>{L('Différence du mois')}</dt><dd>{fmt(m.net)}</dd></div>
    </dl>; })()}
    <p className="c5-note">{L('La différence est l’argent reçu moins l’argent dépensé. Ce n’est ni un bénéfice ni ton solde bancaire.')}</p>
    <dl className="c5-chips-row">
      <div><dt>{L('Reçu en espèces')}</dt><dd>{fmt(book.totals.resourcesCash)}</dd></div>
      <div><dt>{L('Reçu autrement')}</dt><dd>{fmt(book.totals.resourcesOther)}</dd></div>
      <div><dt>{L('Dépensé')}</dt><dd>{fmt(book.totals.uses)}</dd></div>
      <div><dt>{L('Différence reçue − dépensée')}</dt><dd>{fmt(book.totals.net)}</dd></div>
    </dl>
    {isOwner && <form onSubmit={submit} className="c5-form">
      <div className="c5-chips-row" role="group" aria-label={L('Type')}>
        {(['RESOURCE', 'USE'] as const).map(n => <button key={n} type="button" className="c5-opt c5-opt-sm" aria-pressed={form.nature === n} onClick={() => setForm({ ...form, nature: n })}>{L(n === 'RESOURCE' ? 'J’ai reçu' : 'J’ai dépensé')}</button>)}
      </div>
      <label>{L('Date')}<input type="date" max={today()} value={form.operationDate} onChange={e => setForm({ ...form, operationDate: e.target.value })} required /></label>
      <label>{L('Montant')} ({shownCurrency})<input inputMode="numeric" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value.replace(/\D/g, '') })} required />{form.amount && <output aria-live="polite">{fmt(Number(form.amount))}</output>}</label>
      <label>{L(form.nature === 'RESOURCE' ? 'Reçu de qui ?' : 'Payé à qui ?')}<input value={form.counterpart} maxLength={200} onChange={e => setForm({ ...form, counterpart: e.target.value })} required /></label>
      <label>{L('Pour quoi ?')}<input value={form.label} maxLength={200} onChange={e => setForm({ ...form, label: e.target.value })} required /></label>
      <div className="c5-chips-row" role="group" aria-label={L('Règlement')}>
        {(['CASH', 'OTHER'] as const).map(p => <button key={p} type="button" className="c5-opt c5-opt-sm" aria-pressed={form.payment === p} onClick={() => setForm({ ...form, payment: p })}>{L(p === 'CASH' ? 'Espèces' : 'Mobile money, banque…')}</button>)}
      </div>
      {error && <p className="one-r-error" role="alert">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" disabled={busy}>{L('Enregistrer')}</button></div>
    </form>}
    {book.entries.length > 0 ? <ul className="c5-list">{[...book.entries].reverse().map(x => <li key={x.id}>
      <span>{x.operationDate} · {L(x.nature === 'RESOURCE' ? 'Reçu' : 'Dépensé')} · <b>{fmt(x.amount)}</b> · {x.label} · {x.counterpart} · {L(x.payment === 'CASH' ? 'Espèces' : 'Autre')}</span>
      {corrected.has(x.id) && <strong className="c5-badge">{L('Corrigée')}</strong>}
      {isOwner && !x.correctsId && !corrected.has(x.id) && <button type="button" className="c5-btn secondary small" onClick={() => void correct(x)}><Undo2 size={14} aria-hidden /> {L('Corriger')}</button>}
    </li>)}</ul> : <p className="c5-note">{L('Aucune opération pour le moment.')}</p>}
    <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => void download().catch(reportLoadError)}><Download size={14} aria-hidden /> {L('Télécharger le livre')}</button></div>
  </section>;
}
