// Back-office dossier sheet (lots 2–4): browser-safe helpers. Presentation only — decisions stay server-side.
import { BIRTH_EXTRACT_FIELD, EVIDENCE_FIELDS } from './compliance';

/** Ready-made review sentences the operator can pick, then edit (lot 4). Never sent without the operator's click. */
export const REVIEW_NOTES: { id: string; text: string; kind: 'missing' | 'ok' }[] = [
  { id: 'id-unreadable', kind: 'missing', text: 'Ta CNI ou ton passeport est illisible : envoie une photo nette, sans reflet, avec les quatre coins visibles.' },
  { id: 'id-expired', kind: 'missing', text: 'Ta pièce d’identité est expirée : envoie une pièce encore valide.' },
  { id: 'name-mismatch', kind: 'missing', text: 'Le nom saisi ne correspond pas à celui de ta pièce d’identité : corrige-le ou envoie la bonne pièce.' },
  { id: 'seat-missing', kind: 'missing', text: 'Il manque le justificatif du siège (bail, attestation d’hébergement ou facture d’eau ou d’électricité).' },
  { id: 'address-unclear', kind: 'missing', text: 'L’adresse du siège n’est pas assez précise : ajoute la commune, le quartier et un repère.' },
  { id: 'activity-unclear', kind: 'missing', text: 'Précise ton activité en quelques mots simples (ce que tu vends ou ce que tu fais).' },
  { id: 'all-good', kind: 'ok', text: 'Pièces vérifiées : identité, siège et informations du dossier concordent.' },
];

/** Adds a ready-made sentence to the note once (no duplicate), keeping what the operator already wrote. */
export function addReviewNote(current: string, text: string): string {
  const base = current.trim();
  if (!text.trim() || base.includes(text.trim())) return current;
  return base ? `${base}\n${text.trim()}` : text.trim();
}

/** True when an ID expiry date (YYYY-MM-DD) is strictly before today; unknown dates are never called expired. */
export function idExpired(expiry: unknown, today: string): boolean {
  const s = typeof expiry === 'string' ? expiry.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && s < today;
}

/** Previewable in the sheet: images and PDF only; other files are downloaded. */
export const previewKind = (mime: string): 'image' | 'pdf' | null => mime === 'application/pdf' ? 'pdf' : /^image\/(png|jpe?g|webp|gif)$/.test(mime) ? 'image' : null;

/** Papiers qu'un contrôleur peut demander de refaire, un par un (cahier du 17 décembre, DOS-02). */
export const RETURNABLE_PIECES: readonly string[] = [...EVIDENCE_FIELDS, BIRTH_EXTRACT_FIELD, 'marriageDocumentId', 'authorizationDocumentId', 'lessorIdDocumentId'];
export const PIECE_RETURN_LABEL: Record<string, string> = {
  identityDocumentId: 'Pièce d’identité', seatDocumentId: 'Justificatif du siège', constitutionDocumentId: 'Statuts et autres actes', criminalRecordDocumentId: 'Extrait de casier judiciaire', residenceDocumentId: 'Certificat de résidence',
  [BIRTH_EXTRACT_FIELD]: 'Extrait de naissance', marriageDocumentId: 'Extrait d’acte de mariage', authorizationDocumentId: 'Autorisation préalable d’exercer', lessorIdDocumentId: 'Pièce d’identité du bailleur',
};
export type PieceReturn = { key: string; reason: string; documentId: string };
export const MAX_PIECE_REASON = 300;

/**
 * Motifs par papier écrits au renvoi : chaque motif garde l'identifiant du papier présent à ce moment-là.
 * Entrée invalide → message ; sinon la liste nettoyée (un motif par papier).
 */
export function pieceReturnsFrom(input: unknown, data: Record<string, unknown>): { error: string } | { pieces: PieceReturn[] } {
  if (input === undefined || input === null) return { pieces: [] };
  if (!Array.isArray(input) || input.length > RETURNABLE_PIECES.length) return { error: 'Liste des papiers à refaire invalide.' };
  const pieces: PieceReturn[] = [];
  for (const raw of input) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const key = typeof o['key'] === 'string' ? o['key'] : '';
    const reason = typeof o['reason'] === 'string' ? o['reason'].trim() : '';
    if (!RETURNABLE_PIECES.includes(key)) return { error: 'Papier inconnu dans la liste à refaire.' };
    if (pieces.some(p => p.key === key)) return { error: 'Un même papier est demandé deux fois.' };
    if (reason.length < 3 || reason.length > MAX_PIECE_REASON) return { error: `Écris le motif de chaque papier à refaire (3 à ${MAX_PIECE_REASON} caractères).` };
    pieces.push({ key, reason, documentId: typeof data[key] === 'string' ? data[key] : '' });
  }
  return { pieces };
}

/**
 * Papiers encore à refaire : un motif tombe de lui-même dès que le client a remplacé ce papier
 * (l'identifiant n'est plus celui du renvoi). Les autres papiers ne sont jamais rouverts.
 */
export function pendingPieceReturns(data: Record<string, unknown>): PieceReturn[] {
  // Stored as JSON text in the dossier data (record values are text, numbers or booleans).
  let list: unknown = data['reviewPieces'];
  if (typeof list === 'string' && list) { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  return list.filter((p): p is PieceReturn => Boolean(p) && typeof p === 'object' && typeof (p as PieceReturn).key === 'string' && typeof (p as PieceReturn).reason === 'string' && typeof (p as PieceReturn).documentId === 'string' && RETURNABLE_PIECES.includes((p as PieceReturn).key))
    .filter(p => (typeof data[p.key] === 'string' ? data[p.key] : '') === p.documentId);
}

/**
 * Second renvoi (décision d'Olivier du 21 déc.) : un motif déjà écrit reste tant que le client n'a pas remplacé
 * ce papier. Un nouveau motif sur le même papier remplace l'ancien ; un papier remplacé perd son ancien motif.
 */
export function mergePieceReturns(asked: PieceReturn[], data: Record<string, unknown>): PieceReturn[] {
  const kept = pendingPieceReturns(data).filter(old => !asked.some(p => p.key === old.key));
  return [...kept, ...asked];
}
