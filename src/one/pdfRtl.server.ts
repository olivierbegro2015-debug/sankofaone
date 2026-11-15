// Server-only right-to-left text layout for pdf-lib: Arabic words are shaped by fontkit (Noto Naskh Arabic, bundled),
// Latin words and numbers keep Helvetica and their left-to-right order inside each run; runs are laid out from the right.
import type { PDFDocument, PDFFont, PDFPage, RGB } from 'pdf-lib';

const AR_CHARS = '\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF';
const ARABIC = new RegExp(`[${AR_CHARS}]`);
const AR_SPLIT = new RegExp(`([${AR_CHARS}]+)`);
const PUNCT = /^[\p{P}\p{S}]+$/u;
export const hasArabic = (s: string) => ARABIC.test(s);

/** Embeds the bundled Arabic font (loaded only when a document needs it). */
export async function embedArabic(pdf: PDFDocument): Promise<PDFFont> {
  const [{ default: fontkit }, { NOTO_NASKH_ARABIC_B64 }] = await Promise.all([import('@pdf-lib/fontkit'), import('./arabicFont.server')]);
  pdf.registerFontkit(fontkit);
  return pdf.embedFont(Uint8Array.from(atob(NOTO_NASKH_ARABIC_B64), c => c.charCodeAt(0)), { subset: true });
}

/** A word piece in logical order; `join` = glued to the previous piece (no space). */
type Unit = { t: string; ar: boolean; join: boolean; punct: boolean };
type Run = { t: string; f: PDFFont };

function unitsOf(text: string, clean: (s: string) => string): Unit[] {
  const out: Unit[] = [];
  for (const w of text.replace(/[\u00a0\u202f]/g, ' ').split(/\s+/).filter(Boolean)) {
    w.split(AR_SPLIT).filter(Boolean).forEach((seg, k) => {
      const ar = ARABIC.test(seg); const t = ar ? seg : clean(seg);
      if (t) out.push({ t, ar, join: k > 0, punct: !ar && PUNCT.test(t) });
    });
  }
  return out;
}

/**
 * Visual runs of one line, right to left: each Arabic word is its own run; consecutive Latin words merge into one
 * left-to-right run; punctuation-only pieces stay separate runs so they sit next to the word they follow in reading order.
 */
function runsOf(line: Unit[], latin: PDFFont, arabic: PDFFont): (Run & { space: boolean })[] {
  const runs: (Run & { space: boolean })[] = [];
  for (const u of line) {
    const last = runs[runs.length - 1]; const prevAr = last?.f === arabic;
    if (!u.ar && last && !prevAr && !u.punct && !(last as { lone?: boolean }).lone) { last.t += (u.join ? '' : ' ') + u.t; continue; }
    const run = { t: u.t, f: u.ar ? arabic : latin, space: runs.length > 0 && !u.join } as Run & { space: boolean; lone?: boolean };
    if (u.punct) run.lone = true;
    runs.push(run);
  }
  return runs;
}

/** Breaks a right-to-left paragraph into lines no wider than `max`. */
export function rtlLines(text: string, size: number, latin: PDFFont, arabic: PDFFont, max: number, clean: (s: string) => string) {
  const space = arabic.widthOfTextAtSize(' ', size);
  const widthOf = (l: Unit[]) => runsOf(l, latin, arabic).reduce((a, r) => a + r.f.widthOfTextAtSize(r.t, size) + (r.space ? space : 0), 0);
  const lines: Unit[][] = []; let line: Unit[] = [];
  for (const u of unitsOf(text, clean)) {
    if (line.length && !u.join && widthOf([...line, u]) > max) { lines.push(line); line = []; }
    line.push(line.length ? u : { ...u, join: false });
  }
  if (line.length) lines.push(line);
  return lines.map(l => ({ runs: runsOf(l, latin, arabic), width: widthOf(l) }));
}

/** Draws one right-to-left line ending at `right`; `bold` thickens the Arabic runs (the bundled font has one weight). */
export function drawRtl(page: PDFPage, line: { runs: (Run & { space: boolean })[] }, right: number, y: number, size: number, color: RGB, arabic: PDFFont, bold = false) {
  const space = arabic.widthOfTextAtSize(' ', size); let x = right; let prev: PDFFont | null = null;
  for (const r of line.runs) {
    // Final Arabic letters (ن, ي…) swash past their advance: a slightly wider gap before a Latin run.
    if (r.space) x -= space + (prev === arabic && r.f !== arabic ? size * 0.3 : 0);
    prev = r.f;
    const w = r.f.widthOfTextAtSize(r.t, size); x -= w;
    page.drawText(r.t, { x, y, size, font: r.f, color });
    if (bold && r.f === arabic) page.drawText(r.t, { x: x + size * 0.03, y, size, font: r.f, color });
  }
}
