// Reconnaissance automatique du type d'un document déposé (demande d'Olivier du 18 déc. 2026 : « tous les documents possibles »).
// Browser-safe, pure rules. The reading only proposes a type, a holder's name and where to file the document: the person
// confirms. It is never an identity check nor a proof of authenticity, and it never copies an ID number.

export const DOC_KINDS = ['ID_CARD', 'PASSPORT', 'DRIVING_LICENCE', 'CONSULAR_CARD', 'RESIDENCE_PERMIT', 'OTHER_ID', 'BIRTH_EXTRACT', 'MARRIAGE_CERT', 'CRIMINAL_RECORD', 'RESIDENCE_CERT',
  'UTILITY_BILL', 'LEASE', 'PROPERTY_TITLE', 'STATUTES', 'REGISTRATION', 'TAX_DOC', 'BANK_DOC', 'INVOICE', 'RECEIPT', 'CONTRACT', 'PAYSLIP', 'OTHER'] as const;
export type DocKind = typeof DOC_KINDS[number];
export const DOC_KIND_LABEL: Record<DocKind, string> = {
  ID_CARD: 'Carte d’identité (CNI)', PASSPORT: 'Passeport', DRIVING_LICENCE: 'Permis de conduire', CONSULAR_CARD: 'Carte consulaire', RESIDENCE_PERMIT: 'Carte de séjour', OTHER_ID: 'Autre pièce d’identité',
  BIRTH_EXTRACT: 'Extrait de naissance', MARRIAGE_CERT: 'Acte de mariage', CRIMINAL_RECORD: 'Casier judiciaire', RESIDENCE_CERT: 'Certificat de résidence',
  UTILITY_BILL: 'Facture d’eau ou d’électricité', LEASE: 'Contrat de bail', PROPERTY_TITLE: 'Titre de propriété', STATUTES: 'Statuts ou acte de société', REGISTRATION: 'Registre de commerce (RCCM)',
  TAX_DOC: 'Document fiscal', BANK_DOC: 'Document bancaire', INVOICE: 'Facture', RECEIPT: 'Reçu', CONTRACT: 'Contrat', PAYSLIP: 'Bulletin de paie', OTHER: 'Autre document',
};
/** Where the vault files each kind (categories of DocumentsView). */
export const VAULT_CATEGORY: Record<DocKind, string> = {
  ID_CARD: 'Identité', PASSPORT: 'Identité', DRIVING_LICENCE: 'Identité', CONSULAR_CARD: 'Identité', RESIDENCE_PERMIT: 'Identité', OTHER_ID: 'Identité',
  BIRTH_EXTRACT: 'Identité', MARRIAGE_CERT: 'Identité', CRIMINAL_RECORD: 'Identité', RESIDENCE_CERT: 'Identité',
  UTILITY_BILL: 'Entreprise', LEASE: 'Juridique', PROPERTY_TITLE: 'Juridique', STATUTES: 'Juridique', REGISTRATION: 'Entreprise',
  TAX_DOC: 'Fiscal', BANK_DOC: 'Financier', INVOICE: 'Comptabilité', RECEIPT: 'Comptabilité', CONTRACT: 'Juridique', PAYSLIP: 'Comptabilité', OTHER: 'Autre',
};
/** Paper of the creation dossier each kind answers. Only the CNI or the passport is the identity document (owner's rule). */
const DOSSIER_PIECE: Partial<Record<DocKind, string>> = {
  ID_CARD: 'identityDocumentId', PASSPORT: 'identityDocumentId', BIRTH_EXTRACT: 'birthExtractDocumentId', CRIMINAL_RECORD: 'criminalRecordDocumentId', RESIDENCE_CERT: 'residenceDocumentId',
  LEASE: 'seatDocumentId', PROPERTY_TITLE: 'seatDocumentId', STATUTES: 'constitutionDocumentId', MARRIAGE_CERT: 'marriageDocumentId',
};
const OTHER_IDS: readonly DocKind[] = ['DRIVING_LICENCE', 'CONSULAR_CARD', 'RESIDENCE_PERMIT', 'OTHER_ID'];
const PERSONAL: readonly DocKind[] = ['ID_CARD', 'PASSPORT', ...OTHER_IDS, 'BIRTH_EXTRACT', 'MARRIAGE_CERT', 'CRIMINAL_RECORD', 'RESIDENCE_CERT', 'PAYSLIP'];

export type Recognition = { kind: DocKind; readable: boolean; /** Person or company the document is about. */ holder: string };
const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\r\n\x00-\x1f<>/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

export function normalizeRecognition(raw: Record<string, unknown>): Recognition {
  const kind = (DOC_KINDS as readonly string[]).includes(String(raw['kind'])) ? raw['kind'] as DocKind : 'OTHER';
  const readable = raw['readable'] === true;
  return { kind: readable ? kind : 'OTHER', readable, holder: readable ? clean(raw['holder'], 80) : '' };
}

/** File name proposed for the vault: the kind, then the holder, keeping the original extension. */
export function suggestedName(r: Recognition, original: string): string {
  if (!r.readable || r.kind === 'OTHER') return original.slice(0, 170);
  const ext = /\.[A-Za-z0-9]{1,5}$/.exec(original)?.[0].toLowerCase() ?? '';
  return `${DOC_KIND_LABEL[r.kind]}${r.holder ? ` — ${r.holder}` : ''}`.slice(0, 170 - ext.length) + ext;
}

export type PieceAdvice = { type: 'MOVE'; key: string } | { type: 'NOT_IDENTITY' } | { type: 'UNEXPECTED' };
/** What to tell the person when the document read does not look like the paper chosen. Null: nothing to say. */
export function pieceAdvice(r: Recognition | null, target: string, uploadable: readonly string[]): PieceAdvice | null {
  if (!r || !r.readable || r.kind === 'OTHER') return null;
  const fits = DOSSIER_PIECE[r.kind];
  // The landlord's ID is an identity document too.
  if (fits === target || (target === 'lessorIdDocumentId' && (fits === 'identityDocumentId' || OTHER_IDS.includes(r.kind)))) return null;
  if (target === 'identityDocumentId' && OTHER_IDS.includes(r.kind)) return { type: 'NOT_IDENTITY' };
  if (fits && uploadable.includes(fits)) return { type: 'MOVE', key: fits };
  // A personal paper filed as a company one (or the reverse) is worth a question; unknown company papers are not.
  return PERSONAL.includes(r.kind) || target === 'identityDocumentId' ? { type: 'UNEXPECTED' } : null;
}
