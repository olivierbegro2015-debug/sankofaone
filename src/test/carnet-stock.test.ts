import { describe, expect, it } from 'vitest';
import { stockAfterSale, stockAfterCancel, stockSelectionError } from '@/one/carnetStock';
import { inputError, payloadKey, prepareOp, type OpInput } from '@/one/carnet';
import { sanitizeCarnetInput } from '@/one/carnetOffline';
import { stockAnswer, stockPrompt, stockSummary } from '@/one/whatsappStock';
import { carnetAnswer, carnetInput, prompt, startCarnetData } from '@/one/whatsappCarnet';
import { salesAnswer, salesPrompt, startSalesData } from '@/one/whatsappSales';
const ID = '11111111-1111-4111-8111-111111111111';
const TODAY='2026-12-29';
const sale: OpInput = { clientRef:'sale-ref-123', kind:'SALE', opDate:TODAY, amount:5000, received:{CASH:5000}, stockId:ID, stockQuantity:3 };
describe('stock après vente — site et WhatsApp', () => {
  it('débite les pièces vendues, mais enregistre un dépassement à zéro avec alerte', () => {
    expect(stockAfterSale(10,3)).toEqual({after:7,warning:false,deducted:3});
    expect(stockAfterSale(2,3)).toEqual({after:0,warning:true,deducted:2});
    expect(stockAfterSale(0,3)).toEqual({after:0,warning:true,deducted:0});
  });
  it('annuler restitue seulement les pièces effectivement débitées, y compris après dépassement', () => {
    expect(stockAfterCancel(7,10,7)).toBe(10);
    expect(stockAfterCancel(0,2,0)).toBe(2);
    expect(stockAfterCancel(5,0,0)).toBe(5);
  });
  it('ne devine jamais l’article et valide quantité entière et référence', () => {
    expect(stockSelectionError({},'SALE')).toBeNull();
    for (const q of [0,-1,1.5,NaN,1e12+1]) expect(stockSelectionError({stockId:ID,stockQuantity:q},'SALE')).not.toBeNull();
    expect(stockSelectionError({stockId:ID,stockQuantity:3},'EXPENSE')).not.toBeNull();
    expect(inputError(sale,TODAY)).toBeNull();
    expect(prepareOp([],sale,TODAY,'XOF')).toMatchObject({op:{stockId:ID,stockQuantity:3}});
  });
  it('conserve article et quantité hors connexion, et les inclut dans la clé anti-doublon', () => {
    const clean=sanitizeCarnetInput(sale)!;
    expect(clean).toMatchObject({stockId:ID,stockQuantity:3});
    expect(payloadKey(clean)).toBe(payloadKey(sale));
    expect(payloadKey({...sale,stockQuantity:4})).not.toBe(payloadKey(sale));
    expect(sanitizeCarnetInput({...sale,stockQuantity:-3})).toBeNull();
    expect(payloadKey({...sale,stockId:null,stockQuantity:null})).toBe(payloadKey({clientRef:sale.clientRef,kind:'SALE',opDate:TODAY,amount:5000,received:{CASH:5000}}));
  });
  it('permet de parcourir tous les articles sur WhatsApp sans perdre le choix ni demander une saisie longue', () => {
    const articles=Array.from({length:19},(_,i)=>({id:ID.slice(0,-2)+String(i).padStart(2,'0'),name:`Article ${i+1}`,qty:10}));
    let d={step:'stock',stockArticles:articles,stockPage:0};
    expect(stockPrompt(d,false,'fr')).toContain('9 · Suite');
    d=stockAnswer(d,'9')!; expect(stockPrompt(d,false,'en')).toContain('Article 9');
    d=stockAnswer(d,'9')!; expect(stockPrompt(d,false,'fr')).toContain('Article 19');
    d=stockAnswer(d,'9')!; expect(d.stockPage).toBe(0);
    expect(stockAnswer(d,'0')).toMatchObject({step:'code',stockPicked:true,stockId:''});
  });
  it('carnet WhatsApp : choisir l’article puis quantité ne suffit pas pour écrire, le code confirme', () => {
    const initial=startCarnetData('u',ID,TODAY,0,[{id:'b',name:'Boutique',currency:'XOF',cashier:true}]);
    const d={...initial,action:'SALE' as const,step:'stock' as const,amount:5000,cash:5000,stockArticles:[{id:ID,name:'Pagne',qty:10}]};
    const picked=carnetAnswer(d,'1','fr',[],0,'next').data!;
    expect(picked.step).toBe('stockQuantity');
    const qty=carnetAnswer(picked,'3','fr',[],0,'next');
    expect(qty.pin).toBeUndefined(); expect(qty.data?.step).toBe('code');
    expect(prompt(qty.data!,'fr')).toContain('Pagne × 3');
    expect(carnetInput(qty.data!)).toMatchObject({stockId:ID,stockQuantity:3});
    expect(carnetAnswer(qty.data!,'482913','fr',[],0,'next').pin).toBe('482913');
  });
  it('facture WhatsApp : même choix au moment d’écrire la vente dans le carnet', () => {
    const d={...startSalesData('u',ID,TODAY,0,true,[{id:'b',name:'Boutique',country:'CI',fcfa:true}]),action:'CASH' as const,step:'stock' as const,stockArticles:[{id:ID,name:'Pagne',qty:10}]};
    const pick=salesAnswer(d,'1','en',[],0,'next').data!;
    const qty=salesAnswer(pick,'3','en',[],0,'next');
    expect(qty.pin).toBeUndefined(); expect(qty.data).toMatchObject({stockId:ID,stockQuantity:3,stockPicked:true,step:'code'});
    for(const lang of ['fr','en','pt','es','ar'] as const) expect(salesPrompt(pick,lang)).toContain('Pagne');
    expect(stockSummary(qty.data!)).toEqual(['📦 Pagne × 3']);
  });
});
