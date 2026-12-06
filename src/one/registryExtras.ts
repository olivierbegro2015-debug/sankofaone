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
export const EXTRA_KEYS_2 = ['stockQty', 'unitCost', 'minQty', 'tmOffice', 'tmNumber', 'filingDate', 'buyer', 'tenderDeadline', 'tenderAmount'] as const;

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
  return null;
}
