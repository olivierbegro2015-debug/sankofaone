import './censusTerms';
import { L, appLocale } from './appI18n';
import { PAYABLE } from './payments';
import { PRICE_HISTORY } from './priceHistory';

/** Back-office : historique des tarifs payables (lecture seule). */
export function AdminPriceHistory() {
  const rows = [...PRICE_HISTORY].sort((a, b) => (b.from ?? '').localeCompare(a.from ?? ''));
  return <section className="c5-panel" aria-labelledby="price-history-title">
    <h2 id="price-history-title" className="c5-panel-title">{L('Historique des tarifs')}</h2>
    <div className="c5-table-wrap"><table className="aicost-table"><thead><tr><th>{L('Produit')}</th><th>{L('Montant')}</th><th>{L('Depuis')}</th><th>{L('Décision')}</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={i}><td data-label={L('Produit')}>{L(PAYABLE[r.product].label)}</td><td data-label={L('Montant')}>{r.amount.toLocaleString(appLocale())} FCFA</td>
        <td data-label={L('Depuis')}>{r.from ? new Date(r.from).toLocaleDateString(appLocale()) : L('Date non enregistrée')}</td><td data-label={L('Décision')}>{L(r.decision)}</td></tr>)}
    </tbody></table></div>
    <p className="c5-note">{L('Montants hors TVA ; la TVA de chaque pays se règle ci-dessus.')}</p>
  </section>;
}
