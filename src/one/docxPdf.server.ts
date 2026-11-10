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

/** Version PDF fidèle au texte d'un projet Word (mise en page simplifiée). Le Word reste le fichier modifiable. */
export async function docxToPdf(docx: Uint8Array, title: string, footer = 'Projet préparé par Sankofa One — non validé, à vérifier avant signature'): Promise<Uint8Array> {
  const zip = new PizZip(docx);
  const header = (zip.file('word/header1.xml')?.asText() ?? '').match(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)?.map(t => unesc(t.replace(/<[^>]+>/g, ''))).join(' ').trim() ?? '';
  const pdf = await PDFDocument.create();
  pdf.setTitle(title); pdf.setAuthor('Sankofa One · Legalis Africa'); pdf.setCreator('Sankofa One — génération automatique');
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
    if (header) page.drawText(clean(header, font).slice(0, 110), { x: M, y: H - 32, size: 7, font, color: GREY });
  };
  newPage();
  // Right-to-left lines: Arabic words are shaped by fontkit (already in visual order); consecutive Latin words or
  // numbers stay one left-to-right run in Helvetica. Units are laid out from the right margin.
  const unitsOf = (text: string, f: PDFFont) => {
    const out: { t: string; f: PDFFont }[] = [];
    for (const w of text.replace(/[\u00a0\u202f]/g, ' ').split(/\s+/).filter(Boolean)) {
      if (ARABIC.test(w)) out.push({ t: w, f: arabic! });
      else { const last = out[out.length - 1]; const c = clean(w, f); if (last && last.f !== arabic) last.t += ` ${c}`; else out.push({ t: c, f }); }
    }
    return out;
  };
  const writeRtl = (text: string, size: number, f: PDFFont, color = INK, center = false, before = 0, after = 4) => {
    y -= before;
    const max = W - 2 * M; const lines: { t: string; f: PDFFont }[][] = []; let line: { t: string; f: PDFFont }[] = []; let width = 0;
    const space = arabic!.widthOfTextAtSize(' ', size);
    for (const u of unitsOf(text, f)) {
      // A long Latin run is split word by word so it can wrap.
      const parts = u.f === arabic ? [u] : u.t.split(' ').map(t => ({ t, f: u.f }));
      for (const pt of parts) {
        const w = pt.f.widthOfTextAtSize(pt.t, size);
        if (line.length && width + space + w > max) { lines.push(line); line = []; width = 0; }
        const last = line[line.length - 1];
        if (last && last.f !== arabic && pt.f !== arabic) { last.t += ` ${pt.t}`; width += space + w; } else { line.push(pt); width += (line.length > 1 ? space : 0) + w; }
      }
    }
    if (line.length) lines.push(line); if (!lines.length) { y -= size * 0.6; return; }
    for (const l of lines) {
      if (y - size < M + 20) newPage();
      y -= size * 1.5;
      const total = l.reduce((a, u, i) => a + u.f.widthOfTextAtSize(u.t, size) + (i ? space : 0), 0);
      let x = center ? (W + total) / 2 : W - M;
      for (const u of l) { const w = u.f.widthOfTextAtSize(u.t, size); x -= w; page!.drawText(u.t, { x, y, size, font: u.f, color }); x -= space; }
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
    if (arabic && ARABIC.test(footer)) {
      let x = W - M;
      for (const u of unitsOf(`${footer} — ${i + 1}/${pages.length}`, font)) { const w = u.f.widthOfTextAtSize(u.t, 7); x -= w; p.drawText(u.t, { x, y: 26, size: 7, font: u.f, color: GREY }); x -= 2; }
    } else p.drawText(clean(`${footer} — page ${i + 1}/${pages.length}`, font), { x: M, y: 26, size: 7, font, color: GREY });
  });
  return pdf.save();
}
