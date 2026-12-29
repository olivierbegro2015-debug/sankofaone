// Shared explicit stock picker for carnet sales and invoice-to-carnet sales.
// The server offers it only after a verified PIN. A second PIN confirms the actual write.
import type { StockArticle } from './carnetStock';
import type { WaLang } from './whatsappTransactionCatalog';
export type WaStock = { stockPicked?: boolean; stockId?: string; stockQuantity?: number; stockArticles?: StockArticle[]; stockPage?: number; stockMore?: boolean };
export const STOCK_SAID = {
  pick: ['📦 Quel article de ton stock as-tu vendu ? Envoie le chiffre.', '📦 Which stock item did you sell? Send the number.', '📦 Que artigo do stock vendeste? Envia o número.', '📦 ¿Qué artículo del stock vendiste? Envía el número.', '📦 أي صنف من المخزون بعت؟ أرسل الرقم.'],
  none: ['0 · Sans article en stock', '0 · No stock item', '0 · Sem artigo em stock', '0 · Sin artículo en stock', '0 · دون صنف من المخزون'],
  next: ['9 · Suite', '9 · Next', '9 · Seguinte', '9 · Siguiente', '9 · التالي'],
  qty: ['🔢 Combien de pièces vendues ? (ex. 2)', '🔢 How many units sold? (e.g. 2)', '🔢 Quantas unidades vendidas? (ex. 2)', '🔢 ¿Cuántas unidades vendidas? (ej. 2)', '🔢 كم وحدة بعت؟ (مثال 2)'],
  warning: ['⚠️ Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.', '⚠️ Stock is zero: quantity sold exceeded recorded stock. Recount your stock.', '⚠️ Stock a zero: a venda ultrapassou o stock registado. Reconta o stock.', '⚠️ Stock a cero: la cantidad vendida superó el stock registrado. Recuenta tu stock.', '⚠️ المخزون صفر: الكمية المباعة تجاوزت المخزون المسجل. أعد الجرد.'],
  updated: ['📦 Stock mis à jour.', '📦 Stock updated.', '📦 Stock atualizado.', '📦 Stock actualizado.', '📦 تم تحديث المخزون.'],
  confirm: ['Le stock baisse seulement après ton code de confirmation.', 'Stock decreases only after your confirmation code.', 'O stock baixa só após o código de confirmação.', 'El stock baja solo tras tu código de confirmación.', 'ينقص المخزون فقط بعد رمز تأكيدك.'],
} satisfies Record<string, readonly [string,string,string,string,string]>;
const text = (row: readonly string[], lang: WaLang) => row[(['fr','en','pt','es','ar'] as const).indexOf(lang)] ?? row[0]!;
export function stockPrompt(d: WaStock, quantity: boolean, lang: WaLang): string {
  if (quantity) return [d.stockArticles?.find(a => a.id === d.stockId)?.name ?? '', text(STOCK_SAID.qty,lang), text(STOCK_SAID.confirm,lang), 'MENU'].join('\n');
  const all = d.stockArticles ?? [], page = d.stockMore === undefined ? d.stockPage ?? 0 : 0;
  return [text(STOCK_SAID.pick,lang), ...all.slice(page*8,page*8+8).map((a,i) => `${i+1} · ${a.name.slice(0,80)} (${a.qty})`), text(STOCK_SAID.none,lang), ...((d.stockMore ?? all.length>8) ? [text(STOCK_SAID.next,lang)] : []), 'MENU'].join('\n');
}
export function stockAnswer<T extends WaStock & { step: string }>(d: T, input: string): T | null {
  if (d.step === 'stock') {
    if (input === '0') return { ...d, stockPicked:true, stockId:'', stockQuantity:0, step:'code' };
    const all = d.stockArticles ?? [];
    if (input === '9' && d.stockMore !== undefined) return null; // Server fetches the next bounded page.
    if (input === '9' && all.length>8) return { ...d, stockPage: ((d.stockPage ?? 0)+1)*8>=all.length ? 0 : (d.stockPage ?? 0)+1 };
    if (!/^[1-8]$/.test(input)) return null;
    const a = all[(d.stockMore === undefined ? d.stockPage ?? 0 : 0)*8+Number(input)-1];
    return a ? { ...d, stockId:a.id, step:'stockQuantity' } : null;
  }
  if (!/^\d{1,13}$/.test(input) || Number(input)<1 || Number(input)>1e12) return null;
  return { ...d, stockPicked:true, stockQuantity:Number(input), step:'code' };
}
export function stockSummary(d: WaStock): string[] {
  const a = d.stockArticles?.find(a => a.id===d.stockId);
  return d.stockId ? [`📦 ${a?.name ?? d.stockId} × ${d.stockQuantity ?? 0}`] : [];
}
export const stockText = (key: keyof typeof STOCK_SAID, lang: WaLang) => text(STOCK_SAID[key],lang);
