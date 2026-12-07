// QR verification of signed documents: browser-safe rules shared by the PDF certificates, the public
// /verifier page and the documents screen. The QR carries a signed address (not guessable); the
// visitor's file is hashed in their own browser and only its SHA-256 is compared — never uploaded.

export type VerifyKind = 'd' | 'p'; // d = document of a business, p = partnership agreement
export type FileMatch = 'exact' | 'later' | 'none';

const TOKEN = /^([dp])\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([A-Za-z0-9_-]{22})$/;

/** Splits a verification token; the signature itself is checked server-side only. */
export function parseVerifyToken(token: string): { kind: VerifyKind; id: string; sig: string } | null {
  const m = TOKEN.exec(token);
  return m ? { kind: m[1] as VerifyKind, id: m[2]!, sig: m[3]! } : null;
}

export const isSha256 = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

/** Plain-language verdict of a file check. */
export const MATCH_TEXT: Record<FileMatch, string> = {
  exact: 'Document authentique : ce fichier est identique, octet par octet, au document signé enregistré sur SANKOFA ONE.',
  later: 'Document authentique : ce fichier est une version signée plus récente du même document (une signature a été ajoutée après celle-ci).',
  none: 'Attention : ce fichier ne correspond pas au document signé. Il a pu être modifié, ou ce n’est pas le bon fichier.',
};

/** Caption printed under the QR code on each certificate page, per certificate language. */
export const QR_CAPTION: Record<'fr' | 'en' | 'pt' | 'ar', string> = {
  fr: 'Vérifier ce document : scanne ce code',
  en: 'Verify this document: scan this code',
  pt: 'Verificar este documento: digitaliza este código',
  ar: 'Verify this document: scan this code',
};

/** SHA-256 (hex) of bytes. */
export async function sha256Bytes(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

/** SHA-256 of a file, computed in the browser. */
export async function sha256OfFile(file: Blob): Promise<string> { return sha256Bytes(await file.arrayBuffer()); }
