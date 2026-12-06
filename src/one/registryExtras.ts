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
