import '@/one/v5/plainTerms';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Calculator, Camera, FileDown, Paperclip, Wallet } from 'lucide-react';
import { readReceipt } from './receipt.functions';
import { request } from './api';
import { PAY_MODES, QUICK_OPERATIONS, SYSCOHADA_VERSION, autoVat, quickLines, statements, type PayMode, type QuickKind } from './syscohada';
import type { Business, DocumentItem, LedgerEntry } from './types';
import { L } from './appI18n';
import { fcfa } from './money';
import { withAiName } from './djeliPersona';
import { proofFileError, validationSteps } from './ledgerQuick';

type Props = { business: Business; entries: LedgerEntry[]; documents: DocumentItem[]; onRefresh: () => void; startExpense?: boolean };

/** Plain-language income/expense entry plus automatic income statement, balance and VAT summary. */
export function SimpleAccounting({ business, entries, documents, onRefresh, startExpense = false }: Props) {
  const [kind, setKind] = useState<QuickKind>(startExpense ? 'PURCHASE_GOODS' : 'SALE_GOODS');
  const amountRef = useRef<HTMLInputElement>(null);
  // Arrivée par « Enregistrer une dépense » : le montant d'abord, sans graphique ni liste à parcourir.
  useEffect(() => { if (!startExpense) return; const t = setTimeout(() => { amountRef.current?.scrollIntoView({ block: 'center' }); amountRef.current?.focus({ preventScroll: true }); }, 150); return () => clearTimeout(t); }, [startExpense]);
  const [amount, setAmount] = useState('');
  const [pay, setPay] = useState<PayMode>('571');
  const [vat, setVat] = useState(true);
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [doc, setDoc] = useState('');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const isOwner = business.role === 'OWNER';
  const readBase64 = (file: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(file); });
  // Joindre une facture ou un reçu (PDF ou photo) sans lecture automatique : il devient le justificatif choisi.
  const attach = async (file?: File) => {
    if (!file) return; setMsg('');
    const bad = proofFileError(file.type, file.size); if (bad) return setMsg(L(bad));
    setBusy(true);
    try {
      const stored = await request<{ id: string }>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name.slice(0, 160), category: 'Comptabilité', mimeType: file.type, contentBase64: await readBase64(file) }) });
      setDoc(stored.id); onRefresh(); setMsg(L('Justificatif ajouté.'));
    } catch (err) { setMsg(err instanceof Error ? err.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };
  const scan = async (file?: File) => {
    if (!file) return; setMsg('');
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) return setMsg(L('Choisis une photo de 5 Mo maximum.'));
    setScanning(true);
    try {
      const contentBase64 = await readBase64(file);
      const stored = await request<{ id: string }>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: `Reçu ${new Date().toISOString().slice(0, 10)} ${file.name}`.slice(0, 160), category: 'Comptabilité', mimeType: file.type, contentBase64 }) });
      setDoc(stored.id); onRefresh();
      const r = await readReceipt({ data: { mimeType: file.type as 'image/jpeg' | 'image/png', contentBase64 } });
      if (!r.ok) return setMsg(L(r.message) + ' ' + L('Reçu gardé dans tes documents. Complète à la main.'));
      const p = r.result;
      if (!p.readable) return setMsg(L('Reçu difficile à lire. Il est gardé dans tes documents : complète à la main.'));
      setKind(p.kind); if (p.amount) setAmount(String(p.amount)); if (p.date) setDate(p.date); if (p.pay) setPay(p.pay); setVat(p.vatIncluded); if (p.merchant) setLabel(p.merchant);
      setMsg(withAiName(L('Djeli a lu le reçu. Vérifie, corrige si besoin, puis clique sur « Enregistrer ».'), business.country));
    } catch (err) { setMsg(err instanceof Error ? err.message : L('Lecture impossible.')); }
    finally { setScanning(false); }
  };
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`); const [to, setTo] = useState(`${year}-12-31`);
  const [drafts, setDrafts] = useState(false);
  const op = QUICK_OPERATIONS.find(o => o.kind === kind)!;
  const lines = quickLines(kind, Number(amount), pay, vat, label.trim() || op.label, business.country);
  const s = useMemo(() => statements(entries.filter(e => drafts || e.status === 'APPROVED'), from, to), [entries, drafts, from, to]);

  const [validate, setValidate] = useState(true);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg('');
    if (!lines.length) return setMsg(L('Indique un montant entier supérieur à zéro.'));
    if (!doc) return setMsg(L('Choisis la facture ou le reçu dans tes documents.'));
    setBusy(true);
    try {
      const created = await request<LedgerEntry>(`/v2/businesses/${business.id}/journal`, { method: 'POST', body: JSON.stringify({ label: label.trim() || op.label, date, documentId: doc, lines }) });
      setAmount(''); setLabel(''); setDoc('');
      // Le dirigeant peut valider tout de suite (mêmes étapes et mêmes contrôles côté serveur) ; sinon, revue demandée.
      const steps = validate ? validationSteps('DRAFT', isOwner) : [];
      try {
        for (const status of steps) await request(`/v2/businesses/${business.id}/journal/${created.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
        setMsg(steps.includes('APPROVED') ? L('Enregistré et validé : il compte dans tes chiffres.') : steps.length ? L('Enregistré. Le dirigeant doit le valider pour qu’il compte.') : L('Gardé en brouillon. Valide-le dans le journal pour qu’il compte.'));
      } catch { setMsg(L('Enregistré en brouillon, mais la validation n’a pas abouti. Valide-le dans le journal.')); }
      onRefresh();
    }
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
      <div className="one-ledger-form-title"><span><Wallet size={19} />{L(startExpense ? 'Enregistrer une dépense' : 'Saisie simple : recette ou dépense')}</span><label className="one-ledger-button" style={{ cursor: 'pointer' }}><Camera size={16} /> {scanning ? L('Lecture du reçu…') : L('Photographier un reçu')}<input type="file" accept="image/jpeg,image/png" capture="environment" hidden disabled={scanning} onChange={e => { void scan(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
      <div className="one-simple-grid">
        <label>{L('Opération')}<select value={kind} onChange={e => setKind(e.target.value as QuickKind)}>{QUICK_OPERATIONS.map(o => <option key={o.kind} value={o.kind}>{o.income ? '＋ ' : '－ '}{L(o.label)}</option>)}</select></label>
        <label>{L('Montant payé ou reçu (FCFA)')}<input ref={amountRef} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="118000" /></label>
        <label>{L('Moyen de paiement')}<select value={pay} onChange={e => setPay(e.target.value as PayMode)}>{PAY_MODES.map(p => <option key={p.value} value={p.value}>{L(p.label)}</option>)}</select></label>
        <label>{L('Date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>{L('Libellé (facultatif)')}<input value={label} maxLength={160} onChange={e => setLabel(e.target.value)} placeholder={L(op.label)} /></label>
        <label>{L('Justificatif')}<select value={doc} onChange={e => setDoc(e.target.value)}><option value="">{L('Choisir…')}</option>{documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label className="one-ledger-button" style={{ cursor: 'pointer', alignSelf: 'end' }}><Paperclip size={16} /> {L('Joindre une facture ou un reçu')}<input type="file" accept="image/jpeg,image/png,application/pdf" hidden disabled={busy} onChange={e => { void attach(e.target.files?.[0]); e.target.value = ''; }} /></label>
      </div>
      {op.vat && (autoVat(business.country)
        ? <label className="one-simple-check"><input type="checkbox" checked={vat} onChange={e => setVat(e.target.checked)} /> {L('Montant TTC avec TVA 18 %')}</label>
        : <p className="one-simple-check">{L('TVA : taux à confirmer pour ce pays')}</p>)}
      {lines.length > 0 && <details><summary>{L('Voir les comptes utilisés')}</summary><table className="one-ledger-lines one-ledger-read"><thead><tr><th>{L('Compte')}</th><th>{L('Débit')}</th><th>{L('Crédit')}</th></tr></thead><tbody>{lines.map((l, i) => <tr key={i}><td>{l.account}</td><td>{l.debit ? fcfa(l.debit) : ''}</td><td>{l.credit ? fcfa(l.credit) : ''}</td></tr>)}</tbody></table></details>}
      <label className="one-simple-check"><input type="checkbox" checked={validate} onChange={e => setValidate(e.target.checked)} /> {isOwner ? L('Valider tout de suite (elle comptera dans tes chiffres et ne pourra plus être modifiée)') : L('Demander tout de suite la validation au dirigeant')}</label>
      <footer className="one-ledger-form-footer"><span role="status">{msg}</span><button className="one-ledger-button one-ledger-primary" type="submit" disabled={busy}>{L('Enregistrer')}</button></footer>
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
      <p className="one-simple-note">{s.entries} {L('écritures prises en compte')} · {SYSCOHADA_VERSION}. {L('À faire vérifier par un comptable avant de déclarer aux impôts.')}</p>
    </section>
  </div>;
}
