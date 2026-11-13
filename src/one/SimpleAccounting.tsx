import { useMemo, useState, type FormEvent } from 'react';
import { Calculator, Camera, FileDown, Wallet } from 'lucide-react';
import { readReceipt } from './receipt.functions';
import { request } from './api';
import { PAY_MODES, QUICK_OPERATIONS, SYSCOHADA_VERSION, quickLines, statements, type PayMode, type QuickKind } from './syscohada';
import type { Business, DocumentItem, LedgerEntry } from './types';
import { L } from './appI18n';
import { countryPack } from './countries';

type Props = { business: Business; entries: LedgerEntry[]; documents: DocumentItem[]; onRefresh: () => void };

/** Plain-language income/expense entry plus automatic income statement, balance and VAT summary. */
export function SimpleAccounting({ business, entries, documents, onRefresh }: Props) {
  const country = countryPack(business.country);
  const currency = country?.currency ?? 'XOF';
  const fcfa = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n)} ${currency}`;
  const [kind, setKind] = useState<QuickKind>('SALE_GOODS');
  const [amount, setAmount] = useState('');
  const [pay, setPay] = useState<PayMode>('571');
  const [vat, setVat] = useState(business.country === 'CI');
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [doc, setDoc] = useState('');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scan = async (file?: File) => {
    if (!file) return; setMsg('');
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) return setMsg(L('Choisis une photo JPEG ou PNG de 5 Mo maximum.'));
    setScanning(true);
    try {
      const contentBase64 = await new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(file); });
      const stored = await request<{ id: string }>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: `Reçu ${new Date().toISOString().slice(0, 10)} ${file.name}`.slice(0, 160), category: 'Comptabilité', mimeType: file.type, contentBase64 }) });
      setDoc(stored.id); onRefresh();
      const r = await readReceipt({ data: { mimeType: file.type as 'image/jpeg' | 'image/png', contentBase64 } });
      if (!r.ok) return setMsg(L(r.message) + ' ' + L('Le reçu est rangé dans tes documents ; complète la saisie à la main.'));
      const p = r.result;
      if (!p.readable) return setMsg(L('Reçu illisible. Il est rangé dans tes documents ; complète la saisie à la main.'));
      setKind(p.kind); if (p.amount) setAmount(String(p.amount)); if (p.date) setDate(p.date); if (p.pay) setPay(p.pay); setVat(business.country === 'CI' && p.vatIncluded); if (p.merchant) setLabel(p.merchant);
      setMsg(L('Djeli propose ces valeurs à partir du reçu. Vérifie-les, corrige si besoin, puis clique sur « Enregistrer ».'));
    } catch (err) { setMsg(err instanceof Error ? err.message : L('Lecture impossible.')); }
    finally { setScanning(false); }
  };
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`); const [to, setTo] = useState(`${year}-12-31`);
  const [drafts, setDrafts] = useState(false);
  const op = QUICK_OPERATIONS.find(o => o.kind === kind)!;
  const lines = quickLines(kind, Number(amount), pay, vat && business.country === 'CI', label.trim() || op.label);
  const s = useMemo(() => statements(entries.filter(e => drafts || e.status === 'APPROVED'), from, to), [entries, drafts, from, to]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg('');
    if (!lines.length) return setMsg(L('Indique un montant entier supérieur à zéro.'));
    if (!doc) return setMsg(L('Choisis le justificatif (facture, reçu…) dans tes documents.'));
    setBusy(true);
    try { await request(`/v2/businesses/${business.id}/journal`, { method: 'POST', body: JSON.stringify({ label: label.trim() || op.label, date, documentId: doc, lines }) }); setAmount(''); setLabel(''); setMsg(L('Enregistré en brouillon. Valide-le dans le journal pour qu’il compte dans les états.')); onRefresh(); }
    catch (err) { setMsg(err instanceof Error ? err.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  };

  const exportCsv = () => {
    const rows = [['Rubrique', 'Compte', `Montant ${currency}`], ...s.incomeByAccount.map(r => ['Produit', `${r.account} ${r.label}`, String(r.amount)]), ...s.expensesByAccount.map(r => ['Charge', `${r.account} ${r.label}`, String(r.amount)]),
      ['Résultat', '', String(s.result)], ['TVA collectée', '4431', String(s.vatCollected)], ['TVA déductible', '4452', String(s.vatDeductible)], ['TVA à payer', '', String(s.vatDue)],
      ['Trésorerie', '5x', String(s.treasury)], ['Créances clients', '41x', String(s.receivables)], ['Dettes', '40x/42x', String(s.payables)], ['Capital', '10x', String(s.capital)], ['Version', SYSCOHADA_VERSION, '']];
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `etats-${business.name}-${from}-${to}.csv`; a.click();
  };

  if (!country?.ohada) return <section className="one-simple-acc c5-panel">
    <h2>Comptabilité simplifiée en préparation pour ce pays</h2>
    <p>Les imputations SYSCOHADA ne doivent pas être appliquées à une entreprise hors zone OHADA. L'espace de préparation documentaire reste disponible.</p>
  </section>;

  return <div className="one-simple-acc">
    <form className="one-ledger-form" onSubmit={save}>
      <div className="one-ledger-form-title"><span><Wallet size={19} />{L('Saisie simple : recette ou dépense')}</span><label className="one-ledger-button" style={{ cursor: 'pointer' }}><Camera size={16} /> {scanning ? L('Lecture du reçu…') : L('Photographier un reçu')}<input type="file" accept="image/jpeg,image/png" capture="environment" hidden disabled={scanning} onChange={e => { void scan(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
      <div className="one-simple-grid">
        <label>{L('Opération')}<select value={kind} onChange={e => setKind(e.target.value as QuickKind)}>{QUICK_OPERATIONS.map(o => <option key={o.kind} value={o.kind}>{o.income ? '＋ ' : '－ '}{L(o.label)}</option>)}</select></label>
        <label>{L('Montant payé ou reçu ({currency})')}<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="118000" /></label>
        <label>{L('Moyen de paiement')}<select value={pay} onChange={e => setPay(e.target.value as PayMode)}>{PAY_MODES.map(p => <option key={p.value} value={p.value}>{L(p.label)}</option>)}</select></label>
        <label>{L('Date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>{L('Libellé (facultatif)')}<input value={label} maxLength={160} onChange={e => setLabel(e.target.value)} placeholder={L(op.label)} /></label>
        <label>{L('Justificatif')}<select value={doc} onChange={e => setDoc(e.target.value)}><option value="">{L('Choisir…')}</option>{documents.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      </div>
      {op.vat && business.country === 'CI' && <label className="one-simple-check"><input type="checkbox" checked={vat} onChange={e => setVat(e.target.checked)} /> {L('Montant TTC avec TVA 18 %')}</label>}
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
        {business.country === 'CI' && <div><span>{L('TVA à payer (estimation)')}</span><strong>{fcfa(Math.max(0, s.vatDue))}</strong>{s.vatDue < 0 && <small>{L('Crédit de TVA estimé')} : {fcfa(-s.vatDue)}</small>}</div>}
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
      <p className="one-simple-note">{s.entries} {L('écritures prises en compte')} · {SYSCOHADA_VERSION}. {L('Préparation non certifiée à vérifier par un professionnel avant toute déclaration à l’administration compétente.')}</p>
    </section>
  </div>;
}
