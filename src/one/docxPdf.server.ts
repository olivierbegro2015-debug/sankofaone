import PizZip from 'pizzip';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
/** True when a text needs the right-to-left Arabic writer. */
export const isArabic = (s: string) => ARABIC.test(s);

const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
type Block = { text: string; style: string; bold: boolean; center: boolean };

function blocks(xml: string): Block[] {
  const body = xml.slice(xml.indexOf('<w:body>'), xml.lastIndexOf('<w:sectPr') > 0 ? xml.lastIndexOf('<w:sectPr') : undefined);
  const out: Block[] = [];
  // Les tableaux deviennent une ligne par rangée (cellules séparées par « | »).
  const parts = body.split(/(<w:tbl>[\s\S]*?<\/w:tbl>)/);
  for (const part of parts) {
    if (part.startsWith('<w:tbl>')) {
      for (const row of part.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? []) {
        const cells = (row.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? []).map(c => [...c.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => unesc(m[1]!)).join('').trim());
        out.push({ text: cells.join('  |  '), style: 'table', bold: false, center: false });
      }
      continue;
    }
    for (const p of part.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []) {
      const text = [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:(tab|br)\/>/g)].map(m => (m[2] ? ' ' : unesc(m[1] ?? ''))).join('');
      const style = p.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? '';
      out.push({ text, style, bold: /<w:b\/>|<w:b w:val="(1|true)"\/>/.test(p), center: /<w:jc w:val="center"\/>/.test(p) });
    }
  }
  return out;
}

export const SIMPLIFIED_PDF_NOTICE = 'Version PDF simplifiée (texte et mise en page réduite) — le fichier Word fait foi.';
/** Version PDF fidèle au texte d'un projet Word (mise en page simplifiée). Le Word reste le fichier modifiable. */
export async function docxToPdf(docx: Uint8Array, title: string, footer = 'Projet préparé par SANKOFA ONE — non validé, à vérifier avant signature'): Promise<Uint8Array> {
  const zip = new PizZip(docx);
  const header = (zip.file('word/header1.xml')?.asText() ?? '').match(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)?.map(t => unesc(t.replace(/<[^>]+>/g, ''))).join(' ').trim() ?? '';
  const pdf = await PDFDocument.create();
  pdf.setTitle(title); pdf.setAuthor('SANKOFA ONE · Legalis Africa'); pdf.setCreator('SANKOFA ONE — génération automatique');
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const docXml = zip.file('word/document.xml')!.asText();
  let arabic: PDFFont | null = null;
  if (ARABIC.test(docXml) || ARABIC.test(footer)) {
    const [{ default: fontkit }, { NOTO_NASKH_ARABIC_B64 }] = await Promise.all([import('@pdf-lib/fontkit'), import('./arabicFont.server')]);
    pdf.registerFontkit(fontkit);
    arabic = await pdf.embedFont(Uint8Array.from(atob(NOTO_NASKH_ARABIC_B64), c => c.charCodeAt(0)), { subset: true });
  }
  const ok = new Map<string, boolean>();
  const clean = (s: string, f: PDFFont) => [...s.replace(/[\u00a0\u202f]/g, ' ')].map(ch => { const k = ch; if (!ok.has(k)) { try { f.encodeText(ch); ok.set(k, true); } catch { ok.set(k, false); } } return ok.get(k) ? ch : (ch === '\u2713' || ch === '\u2714' ? 'x' : '?'); }).join('');
  const W = 595.28, H = 841.89, M = 56, INK = rgb(0.1, 0.1, 0.12), GREY = rgb(0.4, 0.4, 0.45), NAVY = rgb(0.06, 0.13, 0.27);
  let page: PDFPage, y = 0;
  const newPage = () => {
    page = pdf.addPage([W, H]); y = H - M;
    if (header && arabic && ARABIC.test(header)) drawRtl(page, unitsOf(header, font), W - M, H - 32, 7, arabic.widthOfTextAtSize(' ', 7), GREY);
    else if (header) page.drawText(clean(header, font).slice(0, 110), { x: M, y: H - 32, size: 7, font, color: GREY });
  };
  // Right-to-left lines: Arabic words are shaped by fontkit (already in visual order); consecutive Latin words or
  // numbers stay one left-to-right run in Helvetica. Units are laid out from the right margin.
  type Unit = { t: string; f: PDFFont; join: boolean };
  const AR_SPLIT = /([\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+)/;
  const unitsOf = (text: string, f: PDFFont): Unit[] => {
    const out: Unit[] = [];
    for (const w of text.replace(/[\u00a0\u202f]/g, ' ').split(/\s+/).filter(Boolean)) {
      w.split(AR_SPLIT).filter(Boolean).forEach((seg, k) => {
        const ar = ARABIC.test(seg); const last = out[out.length - 1];
        if (!ar && last && last.f !== arabic) last.t += (k ? '' : ' ') + clean(seg, f);
        else out.push({ t: ar ? seg : clean(seg, f), f: ar ? arabic! : f, join: k > 0 });
      });
    }
    return out;
  };
  const widthOf = (l: Unit[], size: number, space: number) => l.reduce((a, u, i) => a + u.f.widthOfTextAtSize(u.t, size) + (i && !u.join ? space : 0), 0);
  const drawRtl = (p: PDFPage, l: Unit[], x: number, y0: number, size: number, space: number, color: ReturnType<typeof rgb>) => {
    l.forEach((u, i) => { if (i && !u.join) x -= space; const w = u.f.widthOfTextAtSize(u.t, size); x -= w; p.drawText(u.t, { x, y: y0, size, font: u.f, color }); });
  };
  newPage(); // after the RTL helpers it uses for Arabic page headers
  const writeRtl = (text: string, size: number, f: PDFFont, color = INK, center = false, before = 0, after = 4) => {
    y -= before;
    const max = W - 2 * M; const lines: Unit[][] = []; let line: Unit[] = [];
    const space = arabic!.widthOfTextAtSize(' ', size);
    for (const u of unitsOf(text, f)) {
      const parts: Unit[] = u.f === arabic ? [u] : u.t.split(' ').map((t, k) => ({ t, f: u.f, join: k ? false : u.join }));
      for (const pt of parts) {
        if (line.length && !pt.join && widthOf([...line, pt], size, space) > max) { lines.push(line); line = []; }
        line.push(line.length ? pt : { ...pt, join: false });
      }
    }
    if (line.length) lines.push(line); if (!lines.length) { y -= size * 0.6; return; }
    for (const l of lines) {
      if (y - size < M + 20) newPage();
      y -= size * 1.5;
      const total = widthOf(l, size, space);
      drawRtl(page!, l, center ? (W + total) / 2 : W - M, y, size, space, color);
    }
    y -= after;
  };
  const write = (text: string, size: number, f: PDFFont, color = INK, center = false, before = 0, after = 4) => {
    if (arabic && ARABIC.test(text)) { writeRtl(text, size, f, color, center, before, after); return; }
    y -= before;
    const words = clean(text, f).split(/\s+/).filter(Boolean); const max = W - 2 * M; const lines: string[] = []; let line = '';
    for (const w of words) { const t = line ? `${line} ${w}` : w; if (f.widthOfTextAtSize(t, size) > max && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); if (!lines.length) { y -= size * 0.6; return; }
    for (const l of lines) {
      if (y - size < M + 20) newPage();
      y -= size * 1.35;
      page!.drawText(l, { x: center ? (W - f.widthOfTextAtSize(l, size)) / 2 : M, y, size, font: f, color });
    }
    y -= after;
  };
  for (const b of blocks(docXml)) {
    const s = b.style.toLowerCase();
    if (s === 'title') write(b.text, 17, bold, NAVY, b.center, 4, 8);
    else if (s.startsWith('heading') || /^ARTICLE\s+\d+/.test(b.text)) write(b.text, 10.5, bold, NAVY, b.center, 8, 3);
    else if (s === 'legalinfo' || s === 'table') write(b.text, 8, font, s === 'table' ? INK : GREY, b.center, 0, 3);
    else write(b.text, 9.5, b.bold ? bold : font, INK, b.center);
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    // V5.4 (REC-026) : rendu texte simplifié, jamais présenté comme une copie fidèle du Word.
    p.drawText(SIMPLIFIED_PDF_NOTICE, { x: M, y: 36, size: 6.5, font, color: GREY });
    if (arabic && ARABIC.test(footer)) {
      drawRtl(p, unitsOf(`${footer} — ${i + 1}/${pages.length}`, font), W - M, 26, 7, arabic.widthOfTextAtSize(' ', 7), GREY);
    } else p.drawText(clean(`${footer} — page ${i + 1}/${pages.length}`, font), { x: M, y: 26, size: 7, font, color: GREY });
  });
  return pdf.save();
}
