// Deterministic intent recognition, never an authorization or a business write.
export type WaIntent = { feature: string; values: Record<string, string | number | boolean> };
export function normalizeWaCommand(input: string): string {
  return input.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[’']/g, ' ').replace(/\s+/g, ' ').toUpperCase();
}
const commands: Record<string, string> = {
  CARNET: 'carnet', 'MON CARNET': 'carnet', FACTURE: 'invoices', FACTURES: 'invoices', DEVIS: 'invoices', INVOICE: 'invoices', QUOTE: 'invoices', 'MES DEVIS': 'invoices', DOSSIERS: 'dossiers', ENTREPRISE: 'dossiers', PAIEMENT: 'payments', PAYMENT: 'payments', FNE: 'fne',
  CONTRAT: 'contracts', CONTRATS: 'contracts', CONTRACT: 'contracts', DOCUMENTS: 'documents', DOCUMENT: 'documents', SIGNATURE: 'documents',
  FINANCEMENT: 'financing', FUNDING: 'financing', VOYAGE: 'travel', TRAVEL: 'travel', MODIFICATION: 'changes', MODIFICATIONS: 'changes', REGISTRE: 'registry',
  COMPTABILITE: 'ledger', ETATS: 'statements', AUTORISATION: 'permits', OPPORTUNITE: 'opportunities',
  PRODUIT: 'products', PRODUITS: 'products', RENDEZVOUS: 'experts', 'RENDEZ-VOUS': 'experts', EXPERT: 'experts', VERIFICATION: 'registration', REPRENDRE_DOSSIER: 'record-action', CONSULTER: 'overview',
  PAIE: 'payroll', PAYROLL: 'payroll', STOCK: 'stock', ACHATS: 'purchases', CONGES: 'leave', CLIENTS: 'client-followups', RAPPROCHEMENT: 'bank-reconciliation', TUTORIELS: 'tutorials', OFFRES: 'offers', 'SUIVI PNRI': 'pnri-followup',
};
/** Commandes du menu comprises partout, même à la place d'un nom ou d'un motif : elles ne sont jamais enregistrées comme donnée. */
export const WA_GLOBAL_COMMAND = /^(ACCUEIL|AIDE|SOS|BILAN|CAISSE|OFFRES|PROMO|WAVE|LEGER|IMAGES|PRIVE|ASSISTANCE|CONSEILLER|SUPPORT|FONCTIONS|DJELI( IA)?|STOP (IA|AI)|(LANGUE|LANGUAGE|IDIOMA)( \S+)?|(PAYS|COUNTRY|PAIS)( [A-Z]{2})?|CARNET|MON CARNET|FACTURES?|DEVIS|MES DEVIS|INVOICE|QUOTE)$/;

export function resolveWaIntent(input: string): WaIntent | null {
  const word = normalizeWaCommand(input);
  if (word.startsWith('WA:FEATURE:')) return { feature: word.slice(11).toLowerCase(), values: {} };
  const open = /^(?:OUVRIR|OPEN|ABRIR|افتح)\s+([A-Z0-9-]+)$/i.exec(word);
  if (open?.[1]) return { feature: open[1].toLowerCase(), values: {} };
  const exact = commands[word]; if (exact) return { feature: exact, values: {} };
  const views: Record<string, [string, string]> = { SOLDE: ['ACTIVITY', 'CASH'], BENEFICE: ['ACTIVITY', 'CASH'], BALANCE: ['ACTIVITY', 'CASH'], IMPOTS: ['ACTIVITY', 'FISCAL'], ECHEANCES: ['ACTIVITY', 'DEADLINES'], 'MES FACTURES': ['ACTIVITY', 'INVOICES'], 'MES DOCUMENTS': ['FILES', 'DOCUMENTS'], 'MES DOSSIERS': ['FILES', 'FORMALIZATIONS'], ABONNEMENT: ['ACCOUNT', 'SUBSCRIPTION'], EXPORT: ['ACCOUNT', 'EXPORT'], NOTIFICATIONS: ['ACCOUNT', 'NOTIFICATIONS'], CONNEXIONS: ['ACCOUNT', 'CONNECTIONS'], VEILLE: ['FILES', 'WATCH'], 'MES RENDEZ-VOUS': ['SERVICES', 'APPOINTMENTS'], 'MES VOYAGES': ['SERVICES', 'TRAVEL'] };
  const view = views[word]; if (view) return { feature: 'overview', values: { readGroup: view[0], readView: view[1] } };
  // Cahier WhatsApp (pages 8 et 15) : VENTE et DÉPENSE ouvrent le carnet ; un mot seul ne passe aucune écriture.
  if (['VENTE', 'RECETTE', 'SALE', 'DEPENSE', 'DEPENSES', 'EXPENSE'].includes(word)) return { feature: 'carnet', values: { op: ['DEPENSE', 'DEPENSES', 'EXPENSE'].includes(word) ? 'EXPENSE' : 'SALE' } };
  if (word === 'BILAN' || word === 'CAISSE') return { feature: 'carnet', values: { op: word === 'BILAN' ? 'BILAN' : 'VIEW' } };
  const sale = /^(?:J AI VENDU|J AI ENCAISSE|VENTE|RECETTE|I SOLD|SALE)(?: POUR| DE| FOR)?\s+([\d\s.,]+)(?:\s*(?:FCFA|F CFA|XOF|XAF))?(?:\s+(AUJOURD HUI|TODAY))?\.?$/.exec(word);
  const expense = /^(?:J AI DEPENSE|J AI PAYE|DEPENSE|EXPENSE|I SPENT)(?: POUR| DE)?\s+([\d\s.,]+)(?:\s*(?:FCFA|F CFA|XOF|XAF))?(?:\s+(?:POUR|FOR)\s+(.+))?\.?$/.exec(word);
  const matched = sale ?? expense;
  if (matched) {
    const raw = (matched[1] ?? '').trim();
    // Commas/dots are ambiguous decimal separators: only spaces may group integers.
    if (!/^\d{1,3}(?: \d{3})+$/.test(raw) && !/^\d{1,12}$/.test(raw)) return null;
    const amount = Number(raw.replace(/ /g, '')); if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1e12) return null;
    const values: WaIntent['values'] = { op: sale ? 'SALE' : 'EXPENSE', amount };
    if (expense?.[2]) values['label'] = input.trim().slice(0, 200);
    return { feature: 'carnet', values };
  }
  return null;
}