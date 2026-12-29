import { describe, expect, it } from 'vitest';
import { simpleWaText, waReplyPayload } from '@/one/whatsappSimple';
import { carnetAnswer, startCarnetData } from '@/one/whatsappCarnet';
import { transactionMenu, transactionTurn } from '@/one/whatsappTransaction';
import { INITIAL_STATE } from '@/one/whatsappBot';
import { stockPrompt } from '@/one/whatsappStock';
describe('WhatsApp simplifié et interactif',()=>{
  it('consignes sans majuscules, nom officiel et adresses intacts',()=>{
    expect(simpleWaText('SANKOFA ONE · MENU · CARNET · DEVIS · FACTURE · 5000 FCFA · SARL · https://sankofaone.com/DEVis?next=MENU')).toBe('SANKOFA ONE · menu · carnet · devis · facture · 5000 FCFA · SARL · https://sankofaone.com/DEVis?next=MENU');
  });
  it('transforme les choix de paiement en boutons et garde la valeur envoyée',()=>{
    const p=waReplyPayload('2250700000000','Comment ?\n1 · Espèces\n2 · Mobile Money\nmenu');
    expect(p.type).toBe('interactive'); expect(p.interactive?.type).toBe('button');
    expect(p.interactive?.action.buttons?.map(b=>b.reply.id)).toEqual(['1','2']);
    const d={...startCarnetData('u','id','2026-12-29',0,[{id:'b',name:'Boutique',currency:'XOF',cashier:false}]),action:'SALE' as const,step:'paid' as const,amount:5000};
    expect(carnetAnswer(d,'1','fr',[],0,'next').data).toMatchObject({cash:5000,step:'code'});
    expect(carnetAnswer(d,'1','fr',[],0,'next').pin).toBeUndefined();
  });
  it('tous les sept accès restent dans le menu et deviennent une liste cliquable',()=>{
    const body=transactionMenu('fr'); const p=waReplyPayload('2250700000000',body);
    expect(p.type).toBe('interactive'); expect(p.interactive?.type).toBe('list');
    expect(p.interactive?.action.sections?.[0]?.rows).toHaveLength(7);
    for(let i=1;i<=7;i++) expect(transactionTurn({...INITIAL_STATE,country:'CI',answers:{}},String(i),null).replies.length || i===6).toBeTruthy();
    expect(simpleWaText(body)).not.toMatch(/\b(MENU|CARNET|FACTURE|DEVIS)\b/);
  });
  it('stock : la liste interactive inclut sans article et la suite',()=>{
    const body=stockPrompt({stockArticles:Array.from({length:12},(_,i)=>({id:`id${i}`,name:`Article ${i+1}`,qty:10}))},false,'fr');
    const p=waReplyPayload('2250700000000',body);
    expect(p.interactive?.action.sections?.[0]?.rows?.map(r=>r.id)).toEqual(['1','2','3','4','5','6','7','8','0','9']);
  });
  it('ne crée pas de boutons ambigus ni sur un long texte et conserve la confirmation par code',()=>{
    expect(waReplyPayload('2250700000000','1 · A\n1 · B').type).toBe('text');
    expect(waReplyPayload('2250700000000','x'.repeat(1025)+'\n1 · A').type).toBe('text');
    expect(waReplyPayload('2250700000000','Tout est bon ? Envoie ton code secret (6 chiffres).').type).toBe('text');
  });
  it('chaque écran tient dans les limites du téléphone et les libellés restent lisibles',()=>{
    const menus=[transactionMenu('fr'), ...['1','2','3','4','5','6'].map(n=>transactionTurn({...INITIAL_STATE,country:'CI',answers:{}},n,null).replies.join('\n')), 'As-tu déjà une activité ?\n1 · Oui, j’ai une activité\n2 · Non, je veux créer mon entreprise\n3 · Mon entreprise est déjà créée', 'Quel article ?\n1 · Pagne wax grand teint modèle 1\n2 · Pagne wax grand teint modèle 2'];
    for (const body of menus) {
      const p=waReplyPayload('2250700000000',body);
      if (p.type!=='interactive') continue;
      const rows=p.interactive!.action.sections?.[0]?.rows ?? p.interactive!.action.buttons!.map(b=>b.reply);
      expect(new Set(rows.map(r=>r.title)).size).toBe(rows.length);
      for (const r of rows) { expect(r.title.length).toBeLessThanOrEqual(p.interactive!.type==='button' ? 20 : 24); if (p.interactive!.type==='button') expect(r.title).not.toContain('…'); }
    }
    // Three long answers become a list: the whole answer stays readable.
    expect(waReplyPayload('2250700000000',menus[7]!).interactive?.type).toBe('list');
  });
  it('les langues se choisissent d’un toucher',()=>{
    const p=waReplyPayload('2250700000000','LANGUE FR · LANGUAGE EN · IDIOMA PT · IDIOMA ES · LANGUE AR\nLANGUE 4 · Baoulé');
    expect(p.interactive?.action.sections?.[0]?.rows?.map(r=>r.id)).toContain('langue 4');
    expect(transactionTurn({...INITIAL_STATE,country:'CI',answers:{}},'language en',null).replies.join('\n')).toContain('Hello');
  });
});
