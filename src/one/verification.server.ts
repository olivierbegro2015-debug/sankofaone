// Server-only: signed verification addresses and the vector QR drawn on certificate pages.
import QRCode from 'qrcode';
import { rgb, StandardFonts, type PDFDocument, type PDFPage } from 'pdf-lib';
import { publicBaseUrl } from './publicUrl';
import { parseVerifyToken, QR_CAPTION, type VerifyKind } from './verification';

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sig(kind: VerifyKind, id: string) {
  const secret = process.env['TRACKING_SECRET'];
  if (!secret) throw new Error('Vérification indisponible');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`verify:${kind}:${id}`))).slice(0, 22);
}

export async function verificationToken(kind: VerifyKind, id: string) { return `${kind}.${id}.${await sig(kind, id)}`; }
export async function verificationUrl(kind: VerifyKind, id: string) { return `${publicBaseUrl()}/verifier/${await verificationToken(kind, id)}`; }

/** Returns the document reference when the token was issued by this server. */
export async function verifyVerificationToken(token: string): Promise<{ kind: VerifyKind; id: string } | null> {
  const t = parseVerifyToken(token);
  if (!t) return null;
  const expected = await sig(t.kind, t.id);
  let diff = 0; for (let i = 0; i < 22; i++) diff |= expected.charCodeAt(i) ^ t.sig.charCodeAt(i);
  return diff === 0 ? { kind: t.kind, id: t.id } : null;
}

/** Draws the verification QR (vector squares, no canvas) with its caption at the bottom of a page. */
export async function drawVerificationQr(pdf: PDFDocument, page: PDFPage, url: string, o: { lang?: keyof typeof QR_CAPTION; rtl?: boolean } = {}) {
  const size = 74, margin = 44;
  const { width } = page.getSize();
  const x = o.rtl ? margin : width - margin - size, y = margin;
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size, c = size / n;
  page.drawRectangle({ x: x - 4, y: y - 4, width: size + 8, height: size + 8, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.modules.get(r, k)) page.drawRectangle({ x: x + k * c, y: y + size - (r + 1) * c, width: c, height: c, color: rgb(0, 0, 0) });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const caption = QR_CAPTION[o.lang ?? 'fr'].replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
  const tx = o.rtl ? x + size + 12 : x - 12 - Math.max(font.widthOfTextAtSize(caption, 8), font.widthOfTextAtSize(url, 6));
  page.drawText(caption, { x: tx, y: y + size / 2 + 2, size: 8, font, color: rgb(0.13, 0.11, 0.1) });
  page.drawText(url, { x: tx, y: y + size / 2 - 9, size: 6, font, color: rgb(0.45, 0.42, 0.38) });
}
