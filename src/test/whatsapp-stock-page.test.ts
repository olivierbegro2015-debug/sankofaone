import { describe, expect, it } from 'vitest';
import { nextWaStockPage } from '@/one/whatsappStock.server';
import { stockAnswer, stockPrompt } from '@/one/whatsappStock';
import { normalizeState } from '@/one/whatsappBot';
import { startCarnetData, readWaCarnet, WA_CARNET_KEY, type WaCarnet } from '@/one/whatsappCarnet';
import { startSalesData, readWaSales, WA_SALES_KEY } from '@/one/whatsappSales';
const id='11111111-1111-4111-8111-111111111111';
const all=Array.from({length:2000},(_,i)=>({id:id.slice(0,-6)+String(i).padStart(6,'0'),name:`Article ${i} `+'x'.repeat(60),qty:10}));
const engine={handle:async (_m:string,path:string)=>{const page=Number(path.split('/').at(-1));return {items:all.slice(page*8,page*8+8),more:all.length>page*8+8,page};}};
describe('WhatsApp — stock paginé et reprise de conversation',()=>{
 it('2000 articles : la conversation tient sous 4000 caractères, prochaine page et choix conservés',async()=>{
  const d={...startCarnetData('u',id,'2026-12-29',0,[{id:'b',name:'Boutique',currency:'XOF',cashier:false}]),action:'SALE' as const,step:'stock' as const};
  const first=await nextWaStockPage(engine,'b',d,false);
  expect(first.stockArticles).toHaveLength(8);expect(JSON.stringify(first).length).toBeLessThan(4000);
  const normalized=normalizeState({step:'menu',answers:{[WA_CARNET_KEY]:JSON.stringify(first)}});
  const restored=readWaCarnet(normalized.answers,'u',0)!;expect(restored).not.toBeNull();
  const next=await nextWaStockPage(engine,'b',restored,true);expect(next.stockPage).toBe(1);
  expect(stockPrompt(next,false,'fr')).toContain('Article 8');
  const picked=stockAnswer({...next,step:'stock'} as WaCarnet,'1')!;expect(picked.stockId).toBe(all[8]?.id);
  expect(stockAnswer(picked,'3')).toMatchObject({stockPicked:true,stockQuantity:3,step:'code'});
 });
 it('facture : la même page bornée se retrouve dans la conversation, sans catalogue complet',async()=>{
  const d={...startSalesData('u',id,'2026-12-29',0,true,[{id:'b',name:'Boutique',country:'CI',fcfa:true}]),action:'CASH' as const,step:'stock' as const};
  const next=await nextWaStockPage(engine,'b',d,false);
  expect(JSON.stringify(next).length).toBeLessThan(4000);
  const normalized=normalizeState({step:'menu',answers:{[WA_SALES_KEY]:JSON.stringify(next)}});
  expect(readWaSales(normalized.answers,'u',0)?.stockArticles).toHaveLength(8);
 });
 it('une page devenue vide revient au début sans perdre la saisie ni créer une vente',async()=>{
  const d={stockMore:true,stockPage:249};const next=await nextWaStockPage(engine,'b',d,true);
  expect(next.stockPage).toBe(0);expect(next.stockArticles).toHaveLength(8);
 });
});
