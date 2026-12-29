import { L, wholeNumber } from './appI18n';
import type { StockArticle } from './carnetStock';
import './stockSaleTerms';
export function StockSaleFields({ articles, stockId, quantity, onChange, disabled = false }: { articles: readonly StockArticle[]; stockId: string; quantity: string; onChange: (id: string, quantity: string) => void; disabled?: boolean }) {
  if (!articles.length && !stockId) return null;
  const article = articles.find(a => a.id === stockId);
  return <fieldset data-testid="sale-stock" disabled={disabled}>
    <legend>{L('Article vendu (facultatif)')}</legend>
    <label>{L('Article de mon stock')}<select value={stockId} onChange={e => onChange(e.target.value, e.target.value ? quantity || '1' : '')}>
      <option value="">{L('Sans article en stock')}</option>
      {stockId && !article && <option value={stockId}>{L('Article indisponible : choisis à nouveau')}</option>}
      {articles.map(a => <option key={a.id} value={a.id}>{a.name} · {wholeNumber(a.qty)} {L('en stock')}</option>)}
    </select></label>
    {stockId && <><label>{L('Quantité vendue')}<input inputMode="numeric" value={quantity} onChange={e => onChange(stockId, e.target.value.replace(/\D/g, '').slice(0,13))} /></label>
      <p>{L('Le stock baisse seulement quand la vente est enregistrée. Une annulation remet les pièces sorties.')}</p>
      {article && Number(quantity) > article.qty && <p role="status">{L('La quantité dépasse ton stock : la vente sera notée, le stock passera à zéro. Recompte ton stock.')}</p>}
    </>}
  </fieldset>;
}
