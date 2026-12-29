// Explicit stock selection only: never infer an article or a quantity from a label or an amount.
export type StockArticle = { id: string; name: string; qty: number };
export type StockPage = { items: StockArticle[]; more: boolean; page: number };
export type StockSelection = { stockId?: string | null; stockQuantity?: number | null };
export function stockSelectionError(i: StockSelection, kind: string): string | null {
  if (!i.stockId && i.stockQuantity == null) return null;
  if (kind !== 'SALE') return 'Un article en stock ne se rattache qu’à une vente.';
  if (!i.stockId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(i.stockId)) return 'Choisis l’article vendu dans ton stock.';
  if (!Number.isSafeInteger(i.stockQuantity) || (i.stockQuantity ?? 0) < 1 || (i.stockQuantity ?? 0) > 1e12) return 'Écris une quantité vendue entière, supérieure à zéro.';
  return null;
}
/** Same rule as the database trigger: overselling is recorded and reported, never a negative balance. */
export function stockAfterSale(before: number, quantity: number) {
  return { after: Math.max(0, before - quantity), warning: quantity > before, deducted: Math.min(before, quantity) };
}
export function stockAfterCancel(current: number, before: number, after: number) { return current + before - after; }
