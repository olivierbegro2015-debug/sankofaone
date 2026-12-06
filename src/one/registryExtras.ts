// Lot 60-1 (CDC-EXT-060) : F33 bénéficiaires effectifs et F41 sûretés et garanties, inscrits au registre légal.
// Registre interne de l'entreprise : il ne remplace aucune déclaration auprès du RCCM ou d'une autre autorité.
export const SURETY_TYPES = { CAUTION: 'Cautionnement', GAGE: 'Gage', NANTISSEMENT: 'Nantissement', HYPOTHEQUE: 'Hypothèque', GARANTIE_AUTONOME: 'Garantie autonome', AUTRE: 'Autre' } as const;
export const CONTROL_NATURES = { CAPITAL: 'Détention du capital', VOTE: 'Droits de vote', CONTROLE: 'Autre moyen de contrôle' } as const;
export const EXTRA_KEYS = ['nationality', 'holdingPct', 'controlNature', 'since', 'suretyType', 'amount', 'expiryDate', 'creditor'] as const;
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Message d'erreur ou null. */
export function registryExtraError(d: Record<string, unknown>): string | null {
  if (d['entryType'] === 'BENEFICIARY') {
    const pct = Number(d['holdingPct']);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return 'Pourcentage de détention entre 0 et 100.';
    if (!(String(d['controlNature']) in CONTROL_NATURES)) return 'Nature du contrôle invalide.';
    if (d['since'] && !isDate(d['since'])) return 'Date invalide.';
  }
  if (d['entryType'] === 'SURETY') {
    if (!(String(d['suretyType']) in SURETY_TYPES)) return 'Type de sûreté invalide.';
    const a = Number(d['amount']);
    if (!Number.isSafeInteger(a) || a <= 0) return 'Montant garanti invalide.';
    if (d['expiryDate'] && !isDate(d['expiryDate'])) return 'Échéance invalide.';
  }
  return null;
}

/** Sûretés qui arrivent à échéance dans `days` jours (pour les alertes du tableau de bord). */
export function suretiesDueSoon(rows: { data: Record<string, unknown>; status: string }[], now = Date.now(), days = 30) {
  return rows.filter(r => r.status === 'OPEN' && r.data['entryType'] === 'SURETY' && isDate(r.data['expiryDate'])
    && Date.parse(String(r.data['expiryDate'])) - now <= days * 864e5 && Date.parse(String(r.data['expiryDate'])) >= now - 864e5);
}

// Lot 60-2 : F20 stocks et F43 marques, inscrits au registre (mêmes droits, audit et abonnement).
export const TRADEMARK_OFFICES = { OAPI: 'OAPI (pays membres)', ARIPO: 'ARIPO', NATIONAL: 'Office national', WIPO: 'Enregistrement international (OMPI)' } as const;
export const EXTRA_KEYS_2 = ['stockQty', 'unitCost', 'minQty', 'tmOffice', 'tmNumber', 'filingDate', 'buyer', 'tenderDeadline', 'tenderAmount', 'crmStage', 'nextAction', 'dealAmount', 'supplier', 'purchaseAmount', 'purchaseDue', 'purchaseStage', 'contractType', 'hireDate', 'trialEnd', 'contractEnd', 'fromHolder', 'toHolder', 'sharesMoved', 'transferDate', 'approvalDate', 'authority', 'licenceNumber', 'licenceExpiry'] as const;

/** Contrôles des stocks et des marques ; message d'erreur ou null. */
export function registryExtraError2(d: Record<string, unknown>): string | null {
  const int = (v: unknown, min: number) => { const n = Number(v); return Number.isSafeInteger(n) && n >= min; };
  if (d['entryType'] === 'STOCK') {
    if (!int(d['stockQty'], 0)) return 'Quantité en stock invalide.';
    if (!int(d['unitCost'], 0)) return 'Coût unitaire invalide.';
    if (d['minQty'] !== undefined && d['minQty'] !== '' && !int(d['minQty'], 0)) return 'Seuil d’alerte invalide.';
  }
  if (d['entryType'] === 'TRADEMARK') {
    if (!(String(d['tmOffice']) in TRADEMARK_OFFICES)) return 'Office de dépôt invalide.';
    if (!isDate(d['filingDate'])) return 'Date de dépôt invalide.';
  }
  if (d['entryType'] === 'TENDER') {
    if (!isDate(d['tenderDeadline'])) return 'Date limite de dépôt invalide.';
    if (d['tenderAmount'] !== undefined && d['tenderAmount'] !== '' && !int(d['tenderAmount'], 0)) return 'Montant estimé invalide.';
  }
  const optDate = (k: string) => d[k] !== undefined && d[k] !== '' && !isDate(d[k]);
  if (d['entryType'] === 'PROSPECT') {
    if (!(String(d['crmStage']) in CRM_STAGES)) return 'Étape commerciale invalide.';
    if (optDate('nextAction')) return 'Date de relance invalide.';
    if (d['dealAmount'] !== undefined && d['dealAmount'] !== '' && !int(d['dealAmount'], 0)) return 'Montant espéré invalide.';
  }
  if (d['entryType'] === 'PURCHASE') {
    if (!(String(d['purchaseStage']) in PURCHASE_STAGES)) return 'Étape d’achat invalide.';
    if (!int(d['purchaseAmount'], 1)) return 'Montant de la commande invalide.';
    if (optDate('purchaseDue')) return 'Échéance de paiement invalide.';
  }
  if (d['entryType'] === 'EMPLOYEE') {
    if (!(String(d['contractType']) in CONTRACT_TYPES)) return 'Type de contrat invalide.';
    if (!isDate(d['hireDate'])) return 'Date d’embauche invalide.';
    if (optDate('trialEnd') || optDate('contractEnd')) return 'Date invalide.';
    if (d['contractType'] !== 'CDI' && !isDate(d['contractEnd'])) return 'Date de fin du contrat requise.';
    if (isDate(d['contractEnd']) && String(d['contractEnd']) < String(d['hireDate'])) return 'La fin du contrat précède l’embauche.';
  }
  if (d['entryType'] === 'TRANSFER') {
    if (!String(d['fromHolder'] ?? '').trim() || !String(d['toHolder'] ?? '').trim()) return 'Cédant et cessionnaire requis.';
    if (String(d['fromHolder']).trim() === String(d['toHolder']).trim()) return 'Le cédant et le cessionnaire doivent être différents.';
    if (!int(d['sharesMoved'], 1)) return 'Nombre de titres cédés invalide.';
    if (!isDate(d['transferDate'])) return 'Date de cession invalide.';
    if (optDate('approvalDate')) return 'Date d’agrément invalide.';
  }
  if (d['entryType'] === 'LICENCE') {
    if (!String(d['authority'] ?? '').trim()) return 'Autorité de délivrance requise.';
    if (optDate('licenceExpiry')) return 'Date d’expiration invalide.';
  }
  return null;
}

// Lot 60-3 : F29 prospects, F24 achats fournisseurs, F25 salariés (registre interne ; aucune décision RH automatique).
export const CRM_STAGES = { NEW: 'Nouveau contact', QUOTE: 'Devis envoyé', WON: 'Gagné', LOST: 'Perdu' } as const;
export const PURCHASE_STAGES = { ORDERED: 'Commandé', RECEIVED: 'Reçu', INVOICED: 'Facture reçue', PAID: 'Payé' } as const;
export const CONTRACT_TYPES = { CDI: 'CDI', CDD: 'CDD', STAGE: 'Stage', APPRENTI: 'Apprentissage' } as const;
