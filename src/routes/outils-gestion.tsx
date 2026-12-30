import { createFileRoute } from '@tanstack/react-router';
import { DecimalInput } from '@/one/DecimalInput';
import { useState } from 'react';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import { BankRecHistory, CrmFollowups, Leaves, Payslips, PurchaseOrders, StockMoves } from '@/one/SavedTools';
import { cnpsCi, compareOffers, itsCi, parseLines, reconcile, type Offer } from '@/one/gestionTools';

export const Route = createFileRoute('/outils-gestion')({
  head: () => ({ meta: [
    { title: 'Outils de gestion · SANKOFA ONE' },
    { name: 'description', content: 'Rapprochement bancaire et Mobile Money, comparateur de financements et calcul de paie en Côte d’Ivoire.' },
    { property: 'og:title', content: 'Outils de gestion · SANKOFA ONE' },
    { property: 'og:description', content: 'Rapprochement bancaire et Mobile Money, comparateur de financements et calcul de paie en Côte d’Ivoire.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Tools,
});

const n0 = (v: string) => Math.max(0, Number(v.replace(/[\s\u00a0]/g, '').replace(',', '.')) || 0);
const fmt = (n: number) => n.toLocaleString('fr-FR');

function Tools() {
  useLangRefresh();
  const country = usePublicCountry();
  const [st, setSt] = useState(''); const [bk, setBk] = useState('');
  const rec = reconcile(parseLines(st), parseLines(bk));
  const [offers, setOffers] = useState<Offer[]>([{ name: 'Offre 1', amount: 0, ratePct: 0, months: 12, fees: 0 }, { name: 'Offre 2', amount: 0, ratePct: 0, months: 12, fees: 0 }]);
  const ranked = compareOffers(offers);
  const [pay, setPay] = useState({ gross: 0, parts: 1 });
  const its = itsCi(pay.gross, pay.parts); const cnps = cnpsCi(pay.gross);
  const area = { width: '100%', minHeight: 110, fontFamily: 'monospace' } as const;
  return <PublicShell><div className="tutorial-page">
    <h1>{L('Outils de gestion')}</h1>
    <p><small>{L('Les calculs se font sur ton téléphone. Connecte-toi pour enregistrer tes registres et les retrouver plus tard.')}</small></p>

    <h2 id="rapprochement" className="scroll-mt-24">{L('Rapprochement banque ou Mobile Money')}</h2>
    <p>{L('Colle une ligne par opération : date ; montant ; libellé.')}</p>
    <label style={{ display: 'block' }}>{L('Relevé de la banque ou du Mobile Money')}<textarea style={area} value={st} onChange={e => setSt(e.target.value)} placeholder="02/03/2026;15000;Orange Money" /></label>
    <label style={{ display: 'block' }}>{L('Mon cahier (ventes et dépenses)')}<textarea style={area} value={bk} onChange={e => setBk(e.target.value)} placeholder="01/03/2026;15000;Vente" /></label>
    <p aria-live="polite" data-testid="rec-summary">{rec.matched.length} {L('opérations retrouvées')} · {rec.onlyStatement.length} {L('seulement sur le relevé')} · {rec.onlyBooks.length} {L('seulement dans mon cahier')}</p>
    {rec.onlyStatement.length > 0 && <><h3>{L('À vérifier : sur le relevé, pas dans mon cahier')}</h3><ul>{rec.onlyStatement.map((l, i) => <li key={i}>{l.date} · {fmt(l.amount)} · {l.label}</li>)}</ul></>}
    {rec.onlyBooks.length > 0 && <><h3>{L('À vérifier : dans mon cahier, pas sur le relevé')}</h3><ul>{rec.onlyBooks.map((l, i) => <li key={i}>{l.date} · {fmt(l.amount)} · {l.label}</li>)}</ul></>}

    <BankRecHistory summary={{ matched: rec.matched.length, onlyStatement: rec.onlyStatement.length, onlyBooks: rec.onlyBooks.length, gapAmount: rec.onlyStatement.reduce((a, l) => a + l.amount, 0) - rec.onlyBooks.reduce((a, l) => a + l.amount, 0) }} />

    <h2 id="financement" className="scroll-mt-24">{L('Comparer des offres de financement')}</h2>
    <p>{L('Saisis les offres reçues de ta banque ou de ta microfinance.')}</p>
    {offers.map((o, i) => <fieldset key={i} className="c5-card" style={{ padding: 10, margin: '8px 0' }}>
      <legend>{o.name}</legend>
      {([['amount', 'Montant'], ['ratePct', 'Taux (% par an)'], ['months', 'Durée (mois)'], ['fees', 'Frais de dossier']] as const).map(([k, lab]) =>
        <label key={k} style={{ display: 'block' }}>{L(lab)} ({o.name})<DecimalInput value={o[k]} onValue={v => setOffers(list => list.map((x, j) => j === i ? { ...x, [k]: v } : x))} /></label>)}
    </fieldset>)}
    {offers.length < 5 && <button type="button" className="c5-btn secondary" onClick={() => setOffers([...offers, { name: `Offre ${offers.length + 1}`, amount: 0, ratePct: 0, months: 12, fees: 0 }])}>{L('Ajouter une offre')}</button>}
    {ranked.length > 0 && <ol data-testid="offers-ranked">{ranked.map(o => <li key={o.name}><strong>{o.name}</strong> : {L('mensualité')} {fmt(o.monthly)} · {L('coût total')} {fmt(o.totalCost)}</li>)}</ol>}
    <p><small>{L('Calcul indicatif. Seul le contrat de la banque fait foi.')}</small></p>

    {country === 'CI' && <>
      <h2>{L('Paie d’un salarié (Côte d’Ivoire)')}</h2>
      <label style={{ display: 'block' }}>{L('Salaire brut imposable par mois (FCFA)')}<input inputMode="numeric" value={pay.gross || ''} onChange={e => setPay({ ...pay, gross: n0(e.target.value) })} /></label>
      <label style={{ display: 'block' }}>{L('Nombre de parts')}<select value={pay.parts} onChange={e => setPay({ ...pay, parts: Number(e.target.value) })}>{[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(p => <option key={p} value={p}>{String(p).replace('.', ',')}</option>)}</select></label>
      <p aria-live="polite">{L('ITS retenu')} : <strong data-testid="its-net">{fmt(its.net)} FCFA</strong> ({L('impôt brut')} {fmt(its.gross)} − {L('réduction famille')} {fmt(its.ricf)})<br />
        {L('CNPS part salarié')} : {fmt(cnps.employee)} FCFA · {L('CNPS part employeur')} : {fmt(cnps.employer)} FCFA<br />
        {L('Salaire net estimé')} : <strong>{fmt(Math.max(0, pay.gross - its.net - cnps.employee - (pay.gross ? 500 : 0)))} FCFA</strong></p>
      <p><small>{L('Barème ITS : ordonnance 2023-719, en vigueur depuis le 1er janvier 2024 (DGI). CNPS : barème 2025, accident du travail compté à 2 %, CMU 500 FCFA retenus au salarié. Estimation : vérifie avec ton comptable.')} <a href="https://www.dgi.gouv.ci/" target="_blank" rel="noopener">dgi.gouv.ci</a></small></p>
      <div id="paie" className="scroll-mt-24"><Payslips /></div>
      <div id="conges" className="scroll-mt-24"><Leaves /></div>
    </>}
    <div id="stock" className="scroll-mt-24"><StockMoves /></div>
    <div id="achats" className="scroll-mt-24"><PurchaseOrders /></div>
    <div id="clients" className="scroll-mt-24"><CrmFollowups /></div>
  </div></PublicShell>;
}
