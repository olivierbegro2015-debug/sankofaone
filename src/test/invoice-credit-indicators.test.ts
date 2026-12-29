import { describe, expect, it } from 'vitest';
import { invoicePilot, monthlyRevenue } from '@/one/insights';
import { businessAnalysis } from '@/one/dataAnalytics';
import type { RecordItem, LedgerEntry } from '@/one/types';
const now=new Date('2026-12-29T12:00:00Z');
const r=(id:string,amount:number,status='APPROVED',creditFor?:string):RecordItem=>({id,businessId:'b',kind:'invoices',title:id,status,revision:1,createdAt:now.toISOString(),updatedAt:now.toISOString(),data:{client:'Awa',quantity:1,unitPrice:amount,...(creditFor?{creditFor}:{})}});
describe('audit — avoirs et brouillons dans les indicateurs',()=>{
  it('facture un million moins avoir 200 000, brouillon 3 millions exclu',()=>{
    const records=[r('invoice',1000000),r('credit',200000,'APPROVED','invoice'),r('draft',3000000,'DRAFT')];
    const p=invoicePilot(records); expect(p.total).toBe(800000); expect(p.issued).toHaveLength(2); expect(p.pending).toHaveLength(1);
    expect(monthlyRevenue(records,now).at(-1)?.total).toBe(p.total);
    const a=businessAnalysis([],records,now); expect(a.totalIncome).toBe(800000); expect(a.topClients[0]?.value).toBe(800000); expect(a.averageInvoice).toBe(400000);
  });
  it('avoir total : aucune recette ni marge fictive, aucun brouillon ajouté',()=>{
    const a=businessAnalysis([],[r('invoice',1000000),r('credit',1000000,'APPROVED','invoice')],now);
    expect(a.totalIncome).toBe(0); expect(a.margin).toBe(0); expect(a.forecastIncome).toBe(0);
    expect(invoicePilot([r('draft',3000000,'DRAFT')]).total).toBe(0);
    expect(businessAnalysis([],[r('invoice',1000000),r('credit',200000,'DRAFT','invoice')],now).totalIncome).toBe(1000000);
  });
  it('la comptabilité validée garde priorité, sans ajout des factures',()=>{
    const journal:LedgerEntry[]=[{id:'j',businessId:'b',label:'Vente',date:'2026-12-29',documentId:'d',status:'APPROVED',createdAt:now.toISOString(),lines:[{account:'701',label:'Vente',credit:123000,debit:0},{account:'411',label:'Client',credit:0,debit:123000}]}];
    const a=businessAnalysis(journal,[r('invoice',1000000)],now); expect(a.source).toBe('LEDGER');expect(a.totalIncome).toBe(123000);
  });
});
