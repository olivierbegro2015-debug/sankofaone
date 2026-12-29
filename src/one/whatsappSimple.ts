// Presentation only: the same numeric answer reaches the same deterministic rules and PIN gates.
const COMMANDS = /\b(?:MENU|RETOUR|BACK|VOLTAR|VOLVER|ANNULER|CANCEL|CANCELAR|CONTINUER|CONTINUE|CONTINUAR|REPRENDRE|RESUME|LANGUE|LANGUAGE|IDIOMA|PAYS|COUNTRY|PAIS|CARNET|DEVIS|FACTURE|FACTURES|QUOTE|INVOICE|FONCTIONS|FEATURES|FUNCOES|FUNCIONES|RECHERCHE|SEARCH|PESQUISA|BUSCAR|OUVRIR|OPEN|ABRIR|COMPTE|ACCOUNT|CONTA|CUENTA|DJELI|STOP|START|LIER|LINK)\b/g;
/** Do not rewrite links, identifiers, the brand, currency codes or legal acronyms. */
export function simpleWaText(body: string): string {
  return body.split(/(https?:\/\/[^\s]+)/).map((part,i) => i%2 ? part : part.replace(COMMANDS, word => word.toLowerCase())).join('');
}
/** Only an unambiguous, unique numbered list becomes a picker. Typed answers keep working too. */
export function waReplyPayload(to: string, text: string) {
  const body=simpleWaText(text).slice(0,4000);
  const matches=body.split('\n').flatMap(line => { const m=/^([0-9]{1,2}) · (.+)$/.exec(line.trim()); return m ? [{id:m[1]!,label:m[2]!.replace(/\*/g,'').trim()}] : []; });
  // Duplicate numbers mean multiple menus in one answer: keep text rather than send a misleading button.
  if (!matches.length || matches.length>10 || new Set(matches.map(m=>m.id)).size!==matches.length || body.length>1024) return {messaging_product:'whatsapp',recipient_type:'individual',to,type:'text',text:{preview_url:false,body}};
  if(matches.length<=3) return {messaging_product:'whatsapp',recipient_type:'individual',to,type:'interactive',interactive:{type:'button',body:{text:body},action:{buttons:matches.map(m=>({type:'reply',reply:{id:m.id,title:`${m.id} · ${m.label}`.slice(0,20)}}))}}};
  return {messaging_product:'whatsapp',recipient_type:'individual',to,type:'interactive',interactive:{type:'list',body:{text:body},action:{button:'☰',sections:[{rows:matches.map(m=>({id:m.id,title:`${m.id} · ${m.label}`.slice(0,24),...(m.label.length>20 ? {description:m.label.slice(0,72)} : {})}))}]}}};
}
