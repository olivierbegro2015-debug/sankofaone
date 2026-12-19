// Cahier UX PIE-01 à PIE-03 : règles d'ajout d'un papier au dossier, sans dépendance (navigateur et essais).
// Un fichier choisi n'est jamais présenté comme reçu : « Reçu » ne s'affiche qu'après la réponse du serveur.
export const PIECE_MIMES = ['application/pdf', 'image/png', 'image/jpeg'] as const;
export const PIECE_MAX_BYTES = 5 * 1024 * 1024;

/** Refus expliqué avant tout envoi ; null quand le fichier peut partir. */
export function pieceFileError(file: { type: string; size: number }): string | null {
  if (!(PIECE_MIMES as readonly string[]).includes(file.type)) return 'Choisis une photo ou un PDF.';
  if (file.size <= 0) return 'Ce fichier est vide. Choisis-en un autre.';
  if (file.size > PIECE_MAX_BYTES) return 'Fichier trop lourd (5 Mo maximum).';
  return null;
}

export type PieceFlow = 'PICKED' | 'SENDING' | 'RECEIVED';
export const PIECE_FLOW_LABEL: Record<PieceFlow, string> = {
  PICKED: 'Fichier choisi — pas encore envoyé',
  SENDING: 'Envoi en cours…',
  RECEIVED: 'Papier reçu. L’équipe le vérifiera.',
};

/** Seule une image peut être montrée en grand et tournée ; un PDF est désigné par son nom. */
export const piecePreviewable = (type: string) => type === 'image/png' || type === 'image/jpeg';

/** Taille tournée d'un quart de tour : largeur et hauteur échangées. */
export const quarterTurn = (w: number, h: number) => ({ width: h, height: w });
