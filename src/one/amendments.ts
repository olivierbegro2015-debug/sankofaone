// Statutory modifications (browser-safe, versioned). Preparatory only: the
// decision, registration and RCCM filing must be completed with the competent
// authorities; nothing here constitutes an official modification.
export const AMENDMENTS_VERSION = '2026-11-05';

export type AmendmentType = 'SIEGE' | 'CAPITAL' | 'CESSION' | 'GERANT' | 'DISSOLUTION';
type Field = { key: string; label: string; type?: 'text' | 'number' | 'date' | 'area'; required?: boolean };

export interface AmendmentSpec {
  label: string;
  body: string;
  fields: Field[];
  documents: string[];
  formalities: string[];
}

const RCCM = 'Déclaration modificative au registre du commerce (RCCM) dans le mois';
const ANNONCE = 'Avis dans un journal d’annonces légales';

export const AMENDMENTS: Record<AmendmentType, AmendmentSpec> = {
  SIEGE: {
    label: 'Transfert du siège social',
    body: 'Assemblée générale extraordinaire (ou décision de la gérance à faire ratifier si le transfert reste dans le même pays, selon les statuts)',
    fields: [
      { key: 'newAddress', label: 'Nouvelle adresse du siège', type: 'area' },
      { key: 'effectiveDate', label: 'Date d’effet', type: 'date' },
    ],
    documents: ['Procès-verbal de décision', 'Statuts mis à jour', 'Justificatif du nouveau siège (bail ou attestation de domiciliation)'],
    formalities: [ANNONCE, RCCM, 'Mise à jour auprès de l’administration fiscale'],
  },
  CAPITAL: {
    label: 'Augmentation de capital',
    body: 'Assemblée générale extraordinaire',
    fields: [
      { key: 'currentCapital', label: 'Capital actuel (FCFA)', type: 'number' },
      { key: 'newCapital', label: 'Nouveau capital (FCFA)', type: 'number' },
      { key: 'method', label: 'Mode (apports en numéraire, en nature, incorporation de réserves)' },
    ],
    documents: ['Procès-verbal d’assemblée extraordinaire', 'Statuts mis à jour', 'Attestation de dépôt des fonds (apports en numéraire)', 'Rapport d’évaluation des apports en nature, s’il y a lieu'],
    formalities: ['Enregistrement du procès-verbal', ANNONCE, RCCM],
  },
  CESSION: {
    label: 'Cession de parts sociales',
    body: 'Agrément des associés selon les statuts lorsque la cession profite à un tiers',
    fields: [
      { key: 'transferor', label: 'Cédant' },
      { key: 'transferee', label: 'Cessionnaire' },
      { key: 'sharesTransferred', label: 'Nombre de parts cédées', type: 'number' },
      { key: 'price', label: 'Prix de cession (FCFA)', type: 'number' },
    ],
    documents: ['Acte de cession de parts', 'Procès-verbal d’agrément, si requis', 'Statuts mis à jour', 'Pièce d’identité du cessionnaire'],
    formalities: ['Enregistrement de l’acte de cession (droits d’enregistrement)', 'Signification ou dépôt de l’acte à la société', RCCM],
  },
  GERANT: {
    label: 'Changement de gérant ou dirigeant',
    body: 'Assemblée générale ordinaire (ou organe prévu par les statuts)',
    fields: [
      { key: 'outgoingManager', label: 'Dirigeant sortant' },
      { key: 'newManager', label: 'Nouveau dirigeant' },
      { key: 'effectiveDate', label: 'Date d’effet', type: 'date' },
    ],
    documents: ['Procès-verbal de nomination', 'Acceptation de fonctions du nouveau dirigeant', 'Pièce d’identité et casier judiciaire du nouveau dirigeant', 'Déclaration sur l’honneur de non-condamnation'],
    formalities: [ANNONCE, RCCM],
  },
  DISSOLUTION: {
    label: 'Dissolution anticipée',
    body: 'Assemblée générale extraordinaire',
    fields: [
      { key: 'reason', label: 'Motif de la dissolution', type: 'area' },
      { key: 'liquidator', label: 'Liquidateur désigné' },
      { key: 'effectiveDate', label: 'Date d’effet', type: 'date' },
    ],
    documents: ['Procès-verbal de dissolution et de nomination du liquidateur', 'Acceptation du liquidateur', 'Comptes de liquidation (à la clôture)'],
    formalities: ['Enregistrement du procès-verbal', ANNONCE, RCCM + ' (mention de la dissolution)', 'Clôture de la liquidation puis radiation'],
  },
};

export const AMENDMENT_KEYS = ['amendmentType', ...new Set(Object.values(AMENDMENTS).flatMap(a => a.fields.map(f => f.key)))];

/** Date civile stricte (AAAA-MM-JJ) : un 31 avril ou un 30 février est refusé. */
export const isDate = (v: unknown) => { const t = String(v ?? ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false; const d = new Date(`${t}T12:00:00Z`); return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === t; };
const isPositive = (v: unknown) => Number.isSafeInteger(Number(v)) && Number(v) > 0 && String(v).trim() !== '';

/** Returns an error message, or null when the amendment data is complete. */
export function amendmentError(input: Record<string, unknown>): string | null {
  type D = { amendmentType?: unknown; newCapital?: unknown; currentCapital?: unknown; transferor?: unknown; transferee?: unknown; outgoingManager?: unknown; newManager?: unknown; [k: string]: unknown };
  const data = input as D;
  const spec = AMENDMENTS[String(data.amendmentType) as AmendmentType];
  if (!spec) return 'Type de modification invalide.';
  for (const f of spec.fields) {
    const v = data[f.key];
    if (f.type === 'number') { if (!isPositive(v)) return `${f.label} : saisis un nombre entier positif.`; }
    else if (f.type === 'date') { if (!isDate(v)) return `${f.label} : date invalide.`; }
    else if (!String(v ?? '').trim()) return `${f.label} : champ obligatoire.`;
  }
  if (data.amendmentType === 'CAPITAL' && Number(data.newCapital) <= Number(data.currentCapital)) return 'Le nouveau capital doit être supérieur au capital actuel.';
  if (data.amendmentType === 'CESSION' && String(data.transferor).trim().toLowerCase() === String(data.transferee).trim().toLowerCase()) return 'Le cédant et le cessionnaire doivent être différents.';
  if (data.amendmentType === 'GERANT' && String(data.outgoingManager).trim().toLowerCase() === String(data.newManager).trim().toLowerCase()) return 'Le nouveau dirigeant doit être différent du dirigeant sortant.';
  return null;
}

/** Fiche d'une modification statutaire à partir d'une valeur libre (donnée enregistrée, liste déroulante). */
export function amendmentSpec(type: unknown): AmendmentSpec | undefined {
  const key = String(type);
  return Object.prototype.hasOwnProperty.call(AMENDMENTS, key) ? AMENDMENTS[key as AmendmentType] : undefined;
}
