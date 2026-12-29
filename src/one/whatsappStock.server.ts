import type { StockPage } from './carnetStock';
import type { WaStock } from './whatsappStock';
export async function nextWaStockPage<T extends WaStock>(engine: { handle: (method: string, path: string, body: unknown) => Promise<unknown> }, businessId: string, state: T, advance: boolean): Promise<T & WaStock> {
  const next=advance ? (state.stockMore ? (state.stockPage ?? 0)+1 : 0) : 0;
  let page=await engine.handle('GET',`/v2/businesses/${businessId}/carnet/stock/${next}`,{}) as StockPage;
  if (!page.items.length && next>0) page=await engine.handle('GET',`/v2/businesses/${businessId}/carnet/stock/0`,{}) as StockPage;
  return {...state,stockArticles:page.items,stockPage:page.page,stockMore:page.more};
}
