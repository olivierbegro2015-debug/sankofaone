// Back-office dossier sheet (lots 2–4): browser-safe helpers. Presentation only — decisions stay server-side.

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

/** True only when the dossier's own birth-extract field points to an original of this business (never a file
 * name, never a generated draft). The back-office ONECI request link is active only when this is false. */
export function birthExtractProvided(data: Record<string, unknown>, documents: readonly { id: string; category: string }[]): boolean {
  const id = data['birthExtractDocumentId'];
  return typeof id === 'string' && id.length > 0 && documents.some(d => d.id === id && d.category !== 'Formalisation');
}
