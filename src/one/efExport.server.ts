// États financiers, lot 3 : fichiers PDF et Excel d'une version des états. Chaque page porte la mention « projet non validé » ;
// aucun logo, cachet ni marque de la DGI n'est reproduit. Server-only (pdf-lib + PizZip, compatibles Workers).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import PizZip from 'pizzip';
import { DGI_SMT_NOTES, DGI_SN_NOTES } from './efDgiGrid';
import type { Amount, Statements } from './efStatements';

export type ExportMeta = { businessName: string; taxpayerId: string | null; fiscalYear: number; version: number; createdAt: string; firstFiscalYear: boolean };
export const EF_PROJECT_NOTICE = 'PROJET NON VALIDÉ — préparé automatiquement par Sankofa One à partir de tes balances. À faire vérifier et viser par un professionnel habilité. Ce document n’est ni une liasse déposée ni un accusé de la DGI.';
const REGIME = { SMT: 'Système minimal de trésorerie (SMT)', NORMAL: 'Système normal' } as const;

/** Montant affiché en FCFA entiers ; « n.d. » si non disponible (N-1 absent), « s.o. » pour un premier exercice. */
export function amountText(v: Amount, firstYear = false): string {
  if (v === null) return firstYear ? 's.o.' : 'n.d.';
  const f = Math.round(v / 100);
  return f === 0 ? '-' : f.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
}

export async function statementsPdf(s: Statements, m: ExportMeta): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`États financiers ${m.fiscalYear} — projet v${m.version}`); pdf.setAuthor('Sankofa One · Legalis Africa'); pdf.setCreator('Sankofa One — génération automatique');
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ok = new Map<string, boolean>();
  const clean = (t: string, f: PDFFont) => [...t.replace(/[\u00a0\u202f]/g, ' ')].map(ch => { if (!ok.has(ch)) { try { f.encodeText(ch); ok.set(ch, true); } catch { ok.set(ch, false); } } return ok.get(ch) ? ch : '?'; }).join('');
  const W = 841.89, H = 595.28, M = 36, INK = rgb(0.1, 0.1, 0.12), GREY = rgb(0.42, 0.42, 0.46), RED = rgb(0.62, 0.1, 0.1), LINE = rgb(0.82, 0.82, 0.86);
  let page!: PDFPage; let y = 0; let n = 0;
  const footer = (p: PDFPage) => {
    p.drawText(clean(`Sankofa One · ${m.businessName} · exercice ${m.fiscalYear} · version ${m.version} du ${m.createdAt.slice(0, 10)} · règles ${s.generatorVersion} · grille : ${s.gridSource}`, font).slice(0, 190), { x: M, y: 18, size: 6.5, font, color: GREY });
    p.drawText(String(++n), { x: W - M - 10, y: 18, size: 7, font, color: GREY });
  };
  const newPage = () => {
    page = pdf.addPage([W, H]); y = H - M;
    page.drawText(clean('PROJET NON VALIDÉ', bold), { x: M, y, size: 9, font: bold, color: RED });
    page.drawText(clean('À faire vérifier et viser par un professionnel habilité · non déposé', font), { x: M + 110, y, size: 8, font, color: RED });
    y -= 16; footer(page);
  };
  const text = (t: string, size = 9, f = font, color = INK, x = M) => { if (y < 40) newPage(); page.drawText(clean(t, f), { x, y, size, font: f, color }); y -= size + 5; };
  const wrap = (t: string, size: number, width: number, f = font) => {
    const words = clean(t, f).split(/\s+/); const lines: string[] = []; let cur = '';
    for (const w of words) { const next = cur ? `${cur} ${w}` : w; if (f.widthOfTextAtSize(next, size) > width && cur) { lines.push(cur); cur = w; } else cur = next; }
    if (cur) lines.push(cur); return lines;
  };

  newPage();
  text(`États financiers — exercice clos le 31/12/${m.fiscalYear}`, 15, bold);
  text(`${m.businessName}${m.taxpayerId ? ` · NCC ${m.taxpayerId}` : ''}`, 10);
  text(`${REGIME[s.regime]} · SYSCOHADA révisé · Côte d’Ivoire`, 10);
  y -= 4;
  for (const l of wrap(EF_PROJECT_NOTICE, 9, W - 2 * M)) text(l, 9, font, RED);
  y -= 6;

  for (const t of s.tables) {
    const cols = t.columns.length, colW = cols >= 4 ? 105 : 120, labelW = W - 2 * M - 34 - cols * colW;
    if (y < 120) newPage();
    text(t.title, 12, bold); y -= 2;
    const head = () => {
      page.drawText('Réf.', { x: M, y, size: 7.5, font: bold, color: GREY });
      t.columns.forEach((c, j) => { const tx = clean(c === 'Amortissements et dépréciations' ? 'Amort. et dépréc.' : c, bold); const w = bold.widthOfTextAtSize(tx, 7.5); page.drawText(tx, { x: M + 34 + labelW + (j + 1) * colW - w - 4, y, size: 7.5, font: bold, color: GREY }); });
      y -= 4; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE }); y -= 10;
    };
    head();
    for (const r of t.rows) {
      const f = r.total ? bold : font, size = 8;
      const labels = wrap(r.label, size, labelW - 6, f);
      if (y - (labels.length - 1) * 10 < 40) { newPage(); text(`${t.title} (suite)`, 10, bold); head(); }
      page.drawText(r.code, { x: M, y, size, font: f, color: INK });
      labels.forEach((l, k) => page.drawText(l, { x: M + 34, y: y - k * 10, size, font: f, color: INK }));
      r.values.forEach((v, j) => { const tx = amountText(v, m.firstFiscalYear); const w = f.widthOfTextAtSize(tx, size); page.drawText(tx, { x: M + 34 + labelW + (j + 1) * colW - w - 4, y, size, font: f, color: INK }); });
      y -= 10 * labels.length + 2;
      if (r.total) { page.drawLine({ start: { x: M, y: y + 8 }, end: { x: W - M, y: y + 8 }, thickness: 0.3, color: LINE }); }
    }
    y -= 10;
  }

  if (y < 160) newPage();
  text('Contrôles', 12, bold);
  text(`Actif ${amountText(s.controls.actif)} · Passif ${amountText(s.controls.passif)} · ${s.controls.balanced ? 'équilibré' : 'NON ÉQUILIBRÉ'}`, 9);
  text(`Résultat ${amountText(s.controls.result)} · ${s.controls.resultMatches ? 'identique dans tous les états' : 'ÉCART entre les états'}`, 9);
  if (s.controls.tftCash) text(`Tableau des flux : trésorerie de fin ${amountText(s.controls.tftCash.computed)} · bilan ${amountText(s.controls.tftCash.balanceSheet)}`, 9);
  for (const x of s.issues) for (const l of wrap(`${x.level === 'BLOQUANT' ? 'À corriger' : 'À vérifier'} (${x.code}) : ${x.message}`, 8.5, W - 2 * M)) text(l, 8.5, font, x.level === 'BLOQUANT' ? RED : INK);
  y -= 6;
  text('Notes annexes du modèle', 12, bold);
  text('Elles sont à compléter avec le professionnel : Sankofa ne les remplit pas à ta place.', 8.5, font, GREY);
  for (const note of s.regime === 'SMT' ? DGI_SMT_NOTES : DGI_SN_NOTES) text(`Note ${note.n} — ${note.title} : à compléter`, 8);
  return pdf.save();
}

// ---------- Excel (.xlsx minimal, valeurs seulement, sans macro ni formule) ----------
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const colName = (i: number) => { let s = ''; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
type Cell = string | number | null;
function sheetXml(rows: Cell[][], bold: Set<number>, widths: number[]): string {
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => {
    const ref = `${colName(j)}${i + 1}`, st = bold.has(i) ? ' s="1"' : '';
    if (c === null || c === '') return '';
    return typeof c === 'number' ? `<c r="${ref}"${st}><v>${c}</v></c>` : `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`;
}
const fcfaValue = (v: Amount, firstYear: boolean): Cell => v === null ? (firstYear ? 'sans objet' : 'non disponible') : Math.round(v / 100);

export function statementsXlsx(s: Statements, m: ExportMeta): Uint8Array {
  const sheets: { name: string; xml: string }[] = [];
  const intro: Cell[][] = [['PROJET NON VALIDÉ'], [EF_PROJECT_NOTICE], [], ['Entreprise', m.businessName], ['NCC', m.taxpayerId ?? 'non renseigné'], ['Exercice', `clos le 31/12/${m.fiscalYear}`], ['Système', REGIME[s.regime]],
    ['Version', `${m.version} du ${m.createdAt.slice(0, 10)}`], ['Règles', s.generatorVersion], ['Grille', s.gridSource], ['Montants', 'en FCFA ; « non disponible » si la balance N-1 manque (jamais 0)'], [],
    ['Contrôles'], ['Actif', Math.round(s.controls.actif / 100)], ['Passif', Math.round(s.controls.passif / 100)], ['Équilibré', s.controls.balanced ? 'oui' : 'NON'], ['Résultat', Math.round(s.controls.result / 100)],
    ...s.issues.map(x => [x.level === 'BLOQUANT' ? 'À corriger' : 'À vérifier', `${x.code} : ${x.message}`] as Cell[])];
  sheets.push({ name: 'Lisez-moi', xml: sheetXml(intro, new Set([0, 12]), [22, 110]) });
  const names: Record<string, string> = { ACTIF: 'Bilan actif', PASSIF: 'Bilan passif', RESULTAT: 'Compte de résultat', TFT: 'Flux de trésorerie' };
  for (const t of s.tables) {
    const rows: Cell[][] = [[t.title], ['PROJET NON VALIDÉ — à faire vérifier par un professionnel habilité'], [], ['Réf.', 'Libellé', ...t.columns], ...t.rows.map(r => [r.code, r.label, ...r.values.map(v => fcfaValue(v, m.firstFiscalYear))] as Cell[])];
    const bold = new Set([0, 3, ...t.rows.map((r, i) => r.total ? i + 4 : -1).filter(i => i >= 0)]);
    sheets.push({ name: names[t.key] ?? t.key, xml: sheetXml(rows, bold, [7, 62, ...t.columns.map(() => 18)]) });
  }
  const notes: Cell[][] = [['Notes annexes du modèle — à compléter avec le professionnel'], [], ['Note', 'Intitulé', 'État'], ...(s.regime === 'SMT' ? DGI_SMT_NOTES : DGI_SN_NOTES).map(x => [x.n, x.title, 'à compléter'] as Cell[])];
  sheets.push({ name: 'Notes annexes', xml: sheetXml(notes, new Set([0, 2]), [8, 80, 16]) });

  const zip = new PizZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, i) => `<sheet name="${esc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="0"/><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>`);
  sheets.forEach((sh, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sh.xml));
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' });
}
