// Saved registers on /outils-gestion: bank reconciliation, payslips (CI), stock, purchases, leave, client follow-ups.
import { useState, type ReactNode } from 'react';
import { L } from './appI18n';
import './stockReturnTerms';
import { useManagementSave } from './useManagementSave';
import { applyStockMoves, followupsDue, leaveBalance, payslip, purchaseStatus, type Item, type StockMove } from './managementTools';

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
const n0 = (v: string) => Math.max(0, Number(v.replace(/[\s\u00a0]/g, '').replace(',', '.')) || 0);
const today = () => new Date().toISOString().slice(0, 10);
const fieldStyle = { display: 'block', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' } as const;
type Field = { key: string; label: string; type?: 'number' | 'date' | 'month' | 'text'; options?: [string, string][] };

function AddForm({ fields, onAdd, cta }: { fields: Field[]; onAdd: (v: Item) => void; cta: string }) {
  const init = () => Object.fromEntries(fields.map(f => [f.key, f.options ? f.options[0]![0] : f.type === 'date' ? today() : ''])) as Record<string, string>;
  const [v, setV] = useState(init);
  return <form className="c5-card" style={{ padding: 10, margin: '8px 0', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 6, minWidth: 0 }} onSubmit={e => { e.preventDefault(); onAdd(Object.fromEntries(fields.map(f => [f.key, f.type === 'number' ? n0(v[f.key] ?? '') : (v[f.key] ?? '').slice(0, 300)]))); setV(init()); }}>
    {fields.map(f => <label key={f.key} style={{ display: 'block', minWidth: 0 }}>{L(f.label)}{f.options
      ? <select style={fieldStyle} value={v[f.key]} onChange={e => setV({ ...v, [f.key]: e.target.value })}>{f.options.map(([k, l]) => <option key={k} value={k}>{L(l)}</option>)}</select>
      : <input style={fieldStyle} required={f.type !== 'number'} type={f.type === 'date' ? 'date' : f.type === 'month' ? 'month' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} value={v[f.key]} onChange={e => setV({ ...v, [f.key]: e.target.value })} />}</label>)}
    <button className="c5-btn small">{L(cta)}</button>
  </form>;
}

function Section({ title, msg, ready, children }: { title: string; msg: string; ready: boolean; children: ReactNode }) {
  return <section aria-label={L(title)} aria-busy={!ready} style={{ margin: '24px 0' }}><h2>{L(title)}</h2><fieldset disabled={!ready} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>{children}</fieldset>{msg && <p role="status"><small>{msg}</small></p>}</section>;
}
const removeBtn = (onClick: () => void) => <button type="button" className="c5-btn small secondary" onClick={onClick} aria-label={L('Supprimer')}>×</button>;

/** F21/F22 — keeps a dated summary of each reconciliation done on the page. */
export function BankRecHistory({ summary }: { summary: { matched: number; onlyStatement: number; onlyBooks: number; gapAmount: number } }) {
  const s = useManagementSave('bank_rec');
  return <Section title="Mes rapprochements enregistrés" msg={s.msg} ready={s.ready}>
    <button type="button" className="c5-btn small" disabled={summary.matched + summary.onlyStatement + summary.onlyBooks === 0} onClick={() => void s.persist([...s.items, { date: today(), ...summary }])}>{L('Enregistrer ce rapprochement')}</button>
    {s.items.length > 0 && <ul data-testid="rec-history">{[...s.items].reverse().map((i, k) => <li key={k}>{String(i['date'])} · {fmt(Number(i['matched']))} {L('retrouvées')} · {fmt(Number(i['onlyStatement']) + Number(i['onlyBooks']))} {L('à vérifier')} · {L('écart')} {fmt(Number(i['gapAmount']))} FCFA</li>)}</ul>}
  </Section>;
}

/** F26 — complete payslips, saved and printable (Côte d'Ivoire). */
export function Payslips({ company }: { company?: string }) {
  const s = useManagementSave('payslips'); const [show, setShow] = useState<number | null>(null);
  const add = (v: Item) => void s.persist([...s.items, v]);
  const slip = show === null ? null : s.items[show]; const r = slip ? payslip({ employee: String(slip['employee']), month: String(slip['month']), base: Number(slip['base']), bonuses: Number(slip['bonuses']), allowances: Number(slip['allowances']), parts: Number(slip['parts']) || 1, expat: slip['expat'] === 'YES' }) : null;
  return <Section title="Bulletins de paie" msg={s.msg} ready={s.ready}>
    <AddForm cta="Créer le bulletin" onAdd={add} fields={[{ key: 'employee', label: 'Nom du salarié' }, { key: 'job', label: 'Emploi' }, { key: 'month', label: 'Mois', type: 'month' }, { key: 'base', label: 'Salaire de base (FCFA)', type: 'number' }, { key: 'bonuses', label: 'Primes imposables (FCFA)', type: 'number' }, { key: 'allowances', label: 'Indemnités non imposables (FCFA)', type: 'number' }, { key: 'parts', label: 'Nombre de parts', options: ['1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5'].map(p => [p, p.replace('.', ',')]) }, { key: 'expat', label: 'Salarié', options: [['NO', 'Personnel local'], ['YES', 'Expatrié']] }]} />
    {s.items.length > 0 && <ul>{s.items.map((i, k) => <li key={k}><button type="button" className="c5-btn small secondary" onClick={() => setShow(k)}>{String(i['month'])} · {String(i['employee'])}</button> {removeBtn(() => { setShow(null); void s.persist(s.items.filter((_, j) => j !== k)); })}</li>)}</ul>}
    {slip && r && <article className="c5-card payslip" style={{ padding: 14 }} data-testid="payslip">
      <h3>{L('Bulletin de paie')} — {String(slip['month'])}</h3>
      <p>{company ? <>{L('Employeur')} : {company}<br /></> : null}{L('Salarié')} : <strong>{String(slip['employee'])}</strong>{slip['job'] ? ` · ${String(slip['job'])}` : ''}</p>
      <table style={{ width: '100%' }}><tbody>
        <tr><td>{L('Salaire de base')}</td><td style={{ textAlign: 'right' }}>{fmt(Number(slip['base']))}</td></tr>
        <tr><td>{L('Primes imposables')}</td><td style={{ textAlign: 'right' }}>{fmt(Number(slip['bonuses']))}</td></tr>
        <tr><td><strong>{L('Salaire brut')}</strong></td><td style={{ textAlign: 'right' }}><strong>{fmt(r.gross)}</strong></td></tr>
        <tr><td>{L('CNPS retraite (part salarié)')}</td><td style={{ textAlign: 'right' }}>− {fmt(r.cnpsEmployee)}</td></tr>
        <tr><td>{L('ITS (après réduction famille)')}</td><td style={{ textAlign: 'right' }}>− {fmt(r.its)}</td></tr>
        <tr><td>{L('CMU (part salarié)')}</td><td style={{ textAlign: 'right' }}>− {fmt(r.cmuEmployee)}</td></tr>
        <tr><td>{L('Indemnités non imposables')}</td><td style={{ textAlign: 'right' }}>+ {fmt(r.allowances)}</td></tr>
        <tr><td><strong>{L('Net à payer')}</strong></td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} data-testid="payslip-net"><strong>{fmt(r.net)} FCFA</strong></td></tr>
        <tr><td>{L('Charges patronales CNPS et CMU')}</td><td style={{ textAlign: 'right' }}>{fmt(r.cnpsEmployer + r.cmuEmployee)}</td></tr>
        <tr><td>{L('Contribution employeur sur salaires')} ({slip['expat'] === 'YES' ? '10,4' : '1,2'} %)</td><td style={{ textAlign: 'right' }}>{fmt(r.employerTax)}</td></tr>
        <tr><td>{L('Taxe d’apprentissage FDFP (0,4 %)')}</td><td style={{ textAlign: 'right' }}>{fmt(r.apprenticeship)}</td></tr>
        <tr><td>{L('Formation professionnelle continue FDFP (1,2 %)')}</td><td style={{ textAlign: 'right' }}>{fmt(r.training)}</td></tr>
        <tr><td>{L('Coût total employeur')}</td><td style={{ textAlign: 'right' }}>{fmt(r.employerCost)}</td></tr>
      </tbody></table>
      <p><small>{L('Bulletin préparé par SANKOFA ONE à partir de tes saisies. Vérifié : barème ITS et réduction pour charges de famille (ordonnance 2023-719), taux et plafonds CNPS 2025, CMU 500 + 500 FCFA, taxes employeur 1,2 % ou 10,4 % et FDFP 0,4 % + 1,2 % (CGI art. 143 et 146), base CNPS au moins égale au SMIG (75 000 FCFA).')}</small></p>
      <p><small><strong>{L('À confirmer par ton comptable')}</strong> : {L('taux accident du travail de ton secteur (2 % appliqué, de 2 à 5 %) ; CMU du conjoint et des enfants ; indemnités vraiment exonérées d’ITS ; nombre de parts ; plafond des cotisations familiales et accident du travail (70 000 FCFA appliqué, certaines sources indiquent 75 000) ; exonérations de taxes employeur selon ton régime ; temps partiel, heures supplémentaires et avantages en nature ; convention collective.')}</small></p>
      <button type="button" className="c5-btn small" onClick={() => window.print()}>{L('Imprimer le bulletin')}</button>
    </article>}
  </Section>;
}

/** F20 — stock movements; an exit above the stock is refused. */
export function StockMoves() {
  const s = useManagementSave('stock_moves'); const [err, setErr] = useState('');
  const moves = s.items.map(i => ({ item: String(i['item']), kind: String(i['kind']) as StockMove['kind'], qty: Number(i['qty']), date: String(i['date']) }));
  const res = applyStockMoves(moves);
  const add = (v: Item) => { const next = [...moves, { item: String(v['item']).trim(), kind: String(v['kind']) as StockMove['kind'], qty: Number(v['qty']), date: String(v['date']) }];
    if (applyStockMoves(next).refused.length > res.refused.length) { setErr(L('Sortie refusée : il n’y a pas assez de stock.')); return; } setErr(''); void s.persist([...s.items, v]); };
  return <Section title="Stock : entrées, sorties et inventaires" msg={s.msg} ready={s.ready}>
    <AddForm cta="Ajouter le mouvement" onAdd={add} fields={[{ key: 'item', label: 'Article' }, { key: 'kind', label: 'Mouvement', options: [['IN', 'Entrée'], ['OUT', 'Sortie'], ['RETURN', 'Retour client en bon état'], ['RETURN_DEFECT', 'Retour défectueux (non vendable)'], ['DISCARD', 'Retirer un article défectueux'], ['COUNT', 'Inventaire (quantité en bon état)']] }, { key: 'qty', label: 'Quantité', type: 'number' }, { key: 'date', label: 'Date', type: 'date' }]} />
    {err && <p role="alert" className="c5-note">{err}</p>}
    <ul data-testid="stock-list">{Object.entries(res.stock).map(([k, q]) => { const bad = res.defective[k] ?? 0; return <li key={k}>{k} : <strong>{fmt(q)}</strong>{bad > 0 && <> <span>{L('disponible')}</span> · {fmt(bad)} <span>{L('défectueux')}</span> · {fmt(q + bad)} <span>{L('en magasin')}</span></>}</li>; })}</ul>
    <p><small>{L('Un retour ne change pas ta facture : fais l’avoir dans les factures.')}</small></p>
    {res.gaps.length > 0 && <><h3>{L('Écarts d’inventaire')}</h3><ul>{res.gaps.map((g, i) => <li key={i}>{g.item} : {L('attendu')} {fmt(g.expected)}, {L('compté')} {fmt(g.counted)}</li>)}</ul></>}
  </Section>;
}

/** F24 — purchase orders and supplier payments. */
export function PurchaseOrders() {
  const s = useManagementSave('purchase_orders'); const st = purchaseStatus(s.items);
  const STAGES: [string, string][] = [['ORDERED', 'Commandé'], ['RECEIVED', 'Reçu'], ['PAID', 'Payé']];
  return <Section title="Achats et commandes fournisseurs" msg={s.msg} ready={s.ready}>
    <AddForm cta="Ajouter la commande" onAdd={v => void s.persist([...s.items, v])} fields={[{ key: 'supplier', label: 'Fournisseur' }, { key: 'what', label: 'Ce qui est commandé' }, { key: 'amount', label: 'Montant (FCFA)', type: 'number' }, { key: 'dueDate', label: 'À payer avant le', type: 'date' }, { key: 'stage', label: 'Étape', options: STAGES }]} />
    <ul data-testid="po-list">{st.map((p, k) => <li key={k}>{p.supplier} · {String(s.items[k]!['what'] ?? '')} · {fmt(p.amount)} FCFA · <select aria-label={L('Étape')} value={p.stage} onChange={e => void s.persist(s.items.map((x, j) => j === k ? { ...x, stage: e.target.value } : x))}>{STAGES.map(([v, l]) => <option key={v} value={v}>{L(l)}</option>)}</select>{p.overdue && <strong> · {L('En retard')}</strong>} {removeBtn(() => void s.persist(s.items.filter((_, j) => j !== k)))}</li>)}</ul>
    <p>{L('Reste à payer')} : <strong>{fmt(st.filter(p => p.stage !== 'PAID').reduce((a, p) => a + p.amount, 0))} FCFA</strong></p>
  </Section>;
}

/** F25 — leave and absences per employee. */
export function Leaves() {
  const s = useManagementSave('leaves');
  return <Section title="Congés et absences" msg={s.msg} ready={s.ready}>
    <AddForm cta="Ajouter le salarié" onAdd={v => void s.persist([...s.items, v])} fields={[{ key: 'employee', label: 'Nom du salarié' }, { key: 'months', label: 'Mois travaillés depuis le dernier congé', type: 'number' }, { key: 'taken', label: 'Jours de congé déjà pris', type: 'number' }, { key: 'absences', label: 'Jours d’absence', type: 'number' }]} />
    <ul data-testid="leave-list">{s.items.map((i, k) => { const b = leaveBalance(Number(i['months']), Number(i['taken'])); return <li key={k}>{String(i['employee'])} : {L('acquis')} {String(b.earned).replace('.', ',')} · {L('pris')} {b.taken} · <strong>{L('reste')} {String(b.left).replace('.', ',')} {L('jours')}</strong> · {L('absences')} {Number(i['absences']) || 0} {removeBtn(() => void s.persist(s.items.filter((_, j) => j !== k)))}</li>; })}</ul>
    <p><small>{L('Calcul indicatif : 2,2 jours ouvrables par mois de travail (Code du travail de Côte d’Ivoire). La convention collective ou le contrat peut prévoir plus.')}</small></p>
  </Section>;
}

/** F29 — client follow-ups. */
export function CrmFollowups() {
  const s = useManagementSave('crm_followups'); const due = followupsDue(s.items);
  return <Section title="Clients à relancer" msg={s.msg} ready={s.ready}>
    <AddForm cta="Ajouter la relance" onAdd={v => void s.persist([...s.items, { ...v, done: false }])} fields={[{ key: 'name', label: 'Client ou prospect' }, { key: 'phone', label: 'Téléphone ou e-mail' }, { key: 'about', label: 'Sujet' }, { key: 'next', label: 'Relancer le', type: 'date' }]} />
    {due.length > 0 && <p role="status"><strong>{due.length} {L('relance(s) à faire aujourd’hui ou en retard')}</strong></p>}
    <ul data-testid="crm-list">{s.items.map((i, k) => <li key={k}><label><input type="checkbox" checked={i['done'] === true} onChange={e => void s.persist(s.items.map((x, j) => j === k ? { ...x, done: e.target.checked } : x))} /> {String(i['name'])} · {String(i['about'] ?? '')} · {L('le')} {String(i['next'])}</label> {removeBtn(() => void s.persist(s.items.filter((_, j) => j !== k)))}</li>)}</ul>
  </Section>;
}
