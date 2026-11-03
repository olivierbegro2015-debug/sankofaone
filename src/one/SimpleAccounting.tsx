import { useMemo, useState, type FormEvent } from 'react';
import { Calculator, FileDown, Wallet } from 'lucide-react';
import { request } from './api';
import { PAY_MODES, QUICK_OPERATIONS, SYSCOHADA_VERSION, quickLines, statements, type PayMode, type QuickKind } from './syscohada';
import type { Business, DocumentItem, LedgerEntry } from './types';
import { L } from './appI18n';

type Props = { business: Business; entries: LedgerEntry[]; documents: DocumentItem[]; onRefresh: () => void };
const fcfa = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n)} FCFA`;

/** Plain-language income/expense entry plus automatic income statement, balance and VAT summary. */
export function SimpleAccounting({ business, entries, documents, onRefresh }: Props) {
  const [kind, setKind] = useState<QuickKind>('SALE_GOODS');
  const [amount, setAmount] = useState('');
  const [pay, setPay] = useState<PayMode>('571');
  const [vat, setVat] = useState(true);
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [doc, setDoc] = useState('');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`); const [to, setTo] = useState(`${year}-12-31`);
  const [drafts, setDrafts] = useState(false);
  const op = QUICK_OPERATIONS.find(o => o.kind === kind)!;
  const lines = quickLines(kind, Number(amount), pay, vat, label.trim() || op.label);
  const s = useMemo(() => statements(entries.filter(e => drafts || e.status === 'APPROVED'), from, to), [entries, drafts, from, to]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg('');
    if (!lines.length) return setMsg(L('Indiquez un montant entier supérieur à zéro.'));
    if (!doc) return setMsg(L('Choisissez le justificatif (facture, reçu…) dans vos documents.'));
    setBusy(true);
    try { await request(`/v2/businesses/${business.id}/journal`, { method: 'POST', body: JSON.stringify({ label: label.trim() || op.label, date, documentId: doc, lines }) }); setAmount(''); setLabel(''); setMsg(L('Enregistré en brouillon. Validez-le dans le journal pour qu’il compte dans les états.')); onRefresh(); }
    catch (err) { setMsg(err instanceof Error ? err.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };

  const exportCsv = () => {
    const rows = [['Rubrique', 'Compte', 'Montant FCFA'], ...s.incomeByAccount.map(r => ['Produit', `${r.account} ${r.label}`, String(r.amount)]), ...s.expensesByAccount.map(r => ['Charge', `${r.account} ${r.label}`, String(r.amount)]),
      ['Résultat', '', String(s.result)], ['TVA collectée', '4431', String(s.vatCollected)], ['TVA déductible', '4452', String(s.vatDeductible)], ['TVA à payer', '', String(s.vatDue)],
      ['Trésorerie', '5x', String(s.treasury)], ['Créances clients', '41x', String(s.receivables)], ['Dettes', '40x/42x', String(s.payables)], ['Capital', '10x', String(s.capital)], ['Version', SYSCOHADA_VERSION, '']];
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `etats-${business.name}-${from}-${to}.csv`; a.click();
  };

  return <div className="one-simple-acc">
    <form className="one-ledger-form" onSubmit={save}>
      <div className="one-ledger-form-title"><span><Wallet size={19} />{L('Saisie simple : recette ou dépense')}</span><small>SYSCOHADA</small></div>
      <div className="one-simple-grid">
        <label>{L('Opération')}<select value={kind} onChange={e => setKind(e.target.value as QuickKind)}>{QUICK_OPERATIONS.map(o => <option key={o.kind} value={o.kind}>{o.income ? '＋ ' : '－ '}{L(o.label)}</option>)}</select></label>
        <label>{L('Montant payé ou reçu (FCFA)')}<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="118000" /></label>
        <label>{L('Moyen de paiement')}<select value={pay} onChange={e => setPay(e.target.value as PayMode)}>{PAY_MODES.map(p => <option key={p.value} value={p.value}>{L(p.label)}</option>)}</select></label>
        <label>{L('Date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>{L('Libellé (facultatif)')}<input value={label} maxLength={160} onChange={e => setLabel(e.target.value)} placeholder={L(op.label)} /></label>
        <label>{L('Justificatif')}<select value={doc} onChange={e => setDoc(e.target.value)}><option value="">{L('Choisir…')}</option>{documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      </div>
      {op.vat && <label className="one-simple-check"><input type="checkbox" checked={vat} onChange={e => setVat(e.target.checked)} /> {L('Montant TTC avec TVA 18 %')}</label>}
      {lines.length > 0 && <table className="one-ledger-lines one-ledger-read"><thead><tr><th>{L('Compte')}</th><th>{L('Débit')}</th><th>{L('Crédit')}</th></tr></thead><tbody>{lines.map((l, i) => <tr key={i}><td>{l.account}</td><td>{l.debit ? fcfa(l.debit) : ''}</td><td>{l.credit ? fcfa(l.credit) : ''}</td></tr>)}</tbody></table>}
      <footer className="one-ledger-form-footer"><span>{msg}</span><button className="one-ledger-button one-ledger-primary" type="submit" disabled={busy}>{L('Enregistrer')}</button></footer>
    </form>

    <section className="one-ledger-form one-simple-states" aria-label={L('États financiers')}>
      <div className="one-ledger-form-title"><span><Calculator size={19} />{L('États financiers et TVA')}</span><button type="button" className="one-ledger-button" onClick={exportCsv}><FileDown size={16} /> {L('Exporter')}</button></div>
      <div className="one-simple-grid">
        <label>{L('Du')}<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>{L('Au')}<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        <label className="one-simple-check"><input type="checkbox" checked={drafts} onChange={e => setDrafts(e.target.checked)} /> {L('Inclure les brouillons')}</label>
      </div>
      <div className="one-simple-kpis">
        <div><span>{L('Produits')}</span><strong>{fcfa(s.income)}</strong></div>
        <div><span>{L('Charges')}</span><strong>{fcfa(s.expenses)}</strong></div>
        <div className={s.result >= 0 ? 'pos' : 'neg'}><span>{s.result >= 0 ? L('Bénéfice') : L('Perte')}</span><strong>{fcfa(Math.abs(s.result))}</strong></div>
        <div><span>{L('TVA à payer')}</span><strong>{fcfa(Math.max(0, s.vatDue))}</strong>{s.vatDue < 0 && <small>{L('Crédit de TVA')} : {fcfa(-s.vatDue)}</small>}</div>
      </div>
      <div className="one-simple-cols">
        <div><h4>{L('Compte de résultat')}</h4><ul>{[...s.incomeByAccount.map(r => ({ ...r, s: '+' })), ...s.expensesByAccount.map(r => ({ ...r, s: '−' }))].map(r => <li key={r.account}><span>{r.s} {r.account} {L(r.label)}</span><b>{fcfa(r.amount)}</b></li>)}</ul></div>
        <div><h4>{L('Bilan simplifié')}</h4><ul>
          <li><span>{L('Trésorerie (caisse, banque, Mobile Money)')}</span><b>{fcfa(s.treasury)}</b></li>
          <li><span>{L('Créances clients')}</span><b>{fcfa(s.receivables)}</b></li>
          <li><span>{L('Dettes fournisseurs et personnel')}</span><b>{fcfa(s.payables)}</b></li>
          <li><span>{L('Capital')}</span><b>{fcfa(s.capital)}</b></li>
          <li><span>{L('Résultat de la période')}</span><b>{fcfa(s.result)}</b></li>
        </ul></div>
      </div>
      <p className="one-simple-note">{s.entries} {L('écritures prises en compte')} · {SYSCOHADA_VERSION}. {L('Préparation à vérifier par un comptable avant toute déclaration à la DGI.')}</p>
    </section>
  </div>;
}
