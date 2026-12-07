// Server-side rendering of the bankability pack (business plan Word + PDF, pitch deck, teaser, one pager).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { buildDraftDocx } from './draftDocx.server';
import { docxToPdf } from './docxPdf.server';
import { DOC_TEXT, FUNDING_PACK_VERSION, OPTION_TEXT, fmtMoney, parseUseOfFunds, projectFinancials, toNumber, type FundingDoc, type FundingLang, type FundingValues } from './fundingPack';

export type PackBusiness = { name: string; country: string; countryName: string; legalForm: string; activity: string; currency?: string | undefined };
export type PackFile = { doc: FundingDoc; name: string; mimeType: string; bytes: Uint8Array };
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const INK = rgb(0.13, 0.16, 0.32), GOLD = rgb(0.83, 0.62, 0.12), MUTED = rgb(0.42, 0.44, 0.52), PAPER = rgb(0.985, 0.97, 0.94), WHITE = rgb(1, 1, 1), LINE = rgb(0.9, 0.86, 0.78);

/** Characters the standard PDF fonts (WinAnsi) can print; anything else becomes a plain equivalent. */
export function pdfSafe(s: string): string {
  return s.normalize('NFC').replace(/[\u00A0\u202F\u2007\u2009\t]/g, ' ').replace(/[\u2010\u2011\u2012]/g, '-').replace(/\u2032/g, "'")
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF\u2018\u2019\u201A\u201C\u201D\u201E\u2013\u2014\u2022\u2026\u20AC\u0152\u0153\u0160\u0161\u0178\u017D\u017E]/gu, '?');
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split(/\n+/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
      if (line) out.push(line);
      let w = word; while (font.widthOfTextAtSize(w, size) > width && w.length > 1) { let k = w.length; while (k > 1 && font.widthOfTextAtSize(w.slice(0, k), size) > width) k--; out.push(w.slice(0, k)); w = w.slice(k); }
      line = w;
    }
    if (line) out.push(line);
  }
  return out;
}
/** Draws wrapped text inside a box and returns the y below it; lines beyond maxLines end with an ellipsis. */
function para(page: PDFPage, text: string, o: { x: number; y: number; width: number; font: PDFFont; size: number; color?: RGB; maxLines?: number | undefined; gap?: number }): number {
  let lines = wrap(text, o.font, o.size, o.width);
  if (o.maxLines && lines.length > o.maxLines) { lines = lines.slice(0, o.maxLines); lines[lines.length - 1] = lines[lines.length - 1]!.replace(/\s*\S*$/, '') + '…'; }
  const lh = o.size * (o.gap ?? 1.35); let y = o.y;
  for (const l of lines) { page.drawText(l, { x: o.x, y: y - o.size, size: o.size, font: o.font, color: o.color ?? INK }); y -= lh; }
  return y;
}
const t = (s: string) => pdfSafe(s);
const opt = (lang: FundingLang, v: string | undefined) => OPTION_TEXT[lang][v ?? ''] ?? v ?? '';
const today = (lang: FundingLang) => new Date().toLocaleDateString({ fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT', es: 'es-ES' }[lang], { day: 'numeric', month: 'long', year: 'numeric' });

function figuresLines(v: FundingValues, lang: FundingLang, currency?: string): string[] {
  const T = DOC_TEXT[lang]; const f = projectFinancials(v);
  const lines = f.years.map(y => `${T.year} ${y.year} — ${T.revenue} : ${fmtMoney(y.revenue, currency)} · ${T.grossProfit} : ${fmtMoney(y.grossProfit, currency)} · ${T.fixed} : ${fmtMoney(y.fixedCosts, currency)} · ${T.result} : ${fmtMoney(y.result, currency)}`);
  lines.push(`${T.breakEven} : ${fmtMoney(f.breakEvenRevenue, currency)} / ${T.year.toLowerCase()}.`);
  const last = toNumber(v['lastRevenue']); if (last) lines.unshift(`${T.lastRevenue} : ${fmtMoney(last, currency)}.`);
  lines.push(T.hypotheses);
  return lines;
}
function fundsLines(v: FundingValues, lang: FundingLang, currency?: string): string[] {
  const T = DOC_TEXT[lang];
  const lines = [`${T.amount} : ${fmtMoney(toNumber(v['amountNeeded']) ?? 0, currency)} · ${T.type} : ${opt(lang, v['fundingType'])}`];
  const own = toNumber(v['ownContribution']); if (own) lines.push(`${T.own} : ${fmtMoney(own, currency)}`);
  lines.push(`${T.use} :`, ...parseUseOfFunds(v['useOfFunds'] ?? '').map(u => `• ${u.label}${u.amount ? ` : ${fmtMoney(u.amount, currency)}` : ''}`));
  return lines;
}

export function buildBusinessPlanDocx(b: PackBusiness, v: FundingValues, lang: FundingLang): Uint8Array {
  const T = DOC_TEXT[lang]; const c = b.currency;
  const opt2 = (k: string, label: string) => (v[k] ?? '').trim() ? `${label} : ${v[k]!.trim()}` : '';
  const join = (...xs: string[]) => xs.filter(Boolean).join('\n');
  const sections: [string, string][] = [
    [T.summary, join(v['tagline'] ?? '', `${T.stage} : ${opt(lang, v['stage'])}`, `${T.amount} : ${fmtMoney(toNumber(v['amountNeeded']) ?? 0, c)} (${opt(lang, v['fundingType'])})`)],
    [T.project, join(`${T.problem} : ${v['problem']}`, `${T.solution} : ${v['solution']}`, `${T.offer} : ${v['offer']}`)],
    [T.market, join(`${T.customers} : ${v['targetCustomers']}`, opt2('marketSize', T.marketSize))],
    [T.competition, join(opt2('competitors', T.competitors), `${T.advantage} : ${v['advantage']}`)],
    [T.model, join(v['businessModel'] ?? '', opt2('channels', T.channels))],
    [T.team, join(v['team'] ?? '', opt2('employees', T.employees))],
    [T.financials, figuresLines(v, lang, c).join('\n')],
    [T.funding, fundsLines(v, lang, c).join('\n')],
    [T.contact, v['contact'] ?? ''],
  ];
  return buildDraftDocx({
    heading: 'BUSINESS PLAN', title: b.name,
    meta: [`${T.country} : ${b.countryName}`, `${T.legalForm} : ${b.legalForm || '—'}`, `${T.activity} : ${b.activity || '—'}`, `${T.preparedOn} ${today(lang)} · ${new Date().toISOString().slice(11, 16)} UTC · ${FUNDING_PACK_VERSION}`],
    sections, closing: [T.disclaimer], footer: 'SANKOFA ONE · Legalis Africa', articleWord: T.part,
    pageHeader: `${b.name} — Business plan`, pageFooter: T.disclaimer.split('. ')[0] + '.',
  });
}

async function newPdf(title: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(pdfSafe(title)); pdf.setAuthor('SANKOFA ONE · Legalis Africa'); pdf.setCreator(`SANKOFA ONE — ${FUNDING_PACK_VERSION}`); pdf.setCreationDate(new Date());
  return { pdf, font: await pdf.embedFont(StandardFonts.Helvetica), bold: await pdf.embedFont(StandardFonts.HelveticaBold) };
}

/** Bars for the three projected revenue years. */
function revenueBars(page: PDFPage, v: FundingValues, lang: FundingLang, o: { x: number; y: number; w: number; h: number; font: PDFFont; bold: PDFFont; currency?: string | undefined }) {
  const years = projectFinancials(v).years; const max = Math.max(1, ...years.map(y => y.revenue));
  const bw = o.w / 5;
  years.forEach((y, i) => {
    const h = Math.max(4, (y.revenue / max) * (o.h - 40)); const x = o.x + bw * (0.5 + i * 1.6);
    page.drawRectangle({ x, y: o.y + 20, width: bw, height: h, color: i === 2 ? GOLD : INK });
    page.drawText(t(`${DOC_TEXT[lang].year} ${y.year}`), { x, y: o.y + 4, size: 10, font: o.font, color: MUTED });
    page.drawText(t(fmtMoney(y.revenue, o.currency)), { x, y: o.y + 26 + h, size: 10, font: o.bold, color: INK });
  });
}

export async function buildPitchDeck(b: PackBusiness, v: FundingValues, lang: FundingLang): Promise<Uint8Array> {
  const T = DOC_TEXT[lang]; const { pdf, font, bold } = await newPdf(`${b.name} — Pitch deck`);
  const W = 960, H = 540; let n = 0;
  const slide = (title: string) => {
    const p = pdf.addPage([W, H]); n++;
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PAPER });
    p.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: GOLD });
    p.drawText(t(title), { x: 56, y: H - 82, size: 30, font: bold, color: INK });
    p.drawRectangle({ x: 56, y: H - 96, width: 64, height: 4, color: GOLD });
    p.drawText(t(`${b.name} · ${n}`), { x: 56, y: 24, size: 9, font, color: MUTED });
    p.drawText(t('SANKOFA ONE'), { x: W - 120, y: 24, size: 9, font: bold, color: GOLD });
    return p;
  };
  const textSlide = (title: string, blocks: [string, string][]) => {
    const p = slide(title); let y = H - 130;
    for (const [h, body] of blocks) { if (!body.trim()) continue; if (h) { p.drawText(t(h), { x: 56, y: y - 14, size: 14, font: bold, color: GOLD }); y -= 24; } y = para(p, body, { x: 56, y, width: W - 112, font, size: 18, maxLines: Math.max(2, Math.floor((y - 60) / 25 / blocks.length) + 1) }) - 14; }
  };
  // Cover
  const cover = pdf.addPage([W, H]); n++;
  cover.drawRectangle({ x: 0, y: 0, width: W, height: H, color: INK });
  cover.drawRectangle({ x: 0, y: 0, width: 14, height: H, color: GOLD });
  cover.drawText(t('PITCH DECK'), { x: 70, y: H - 120, size: 14, font: bold, color: GOLD });
  para(cover, b.name, { x: 70, y: H - 150, width: W - 140, font: bold, size: 44, color: WHITE, maxLines: 2 });
  para(cover, v['tagline'] ?? '', { x: 70, y: H - 290, width: W - 140, font, size: 20, color: WHITE, maxLines: 3 });
  cover.drawText(t(`${b.countryName} · ${b.activity || ''} · ${today(lang)}`), { x: 70, y: 60, size: 12, font, color: rgb(0.85, 0.85, 0.9) });
  textSlide(T.problem, [['', v['problem'] ?? '']]);
  textSlide(T.solution, [['', v['solution'] ?? ''], [T.offer, v['offer'] ?? '']]);
  textSlide(T.market, [[T.customers, v['targetCustomers'] ?? ''], [T.marketSize, v['marketSize'] ?? '']]);
  textSlide(T.model, [['', v['businessModel'] ?? ''], [T.channels, v['channels'] ?? '']]);
  textSlide(T.competition, [[T.competitors, v['competitors'] ?? ''], [T.advantage, v['advantage'] ?? '']]);
  textSlide(T.team, [['', v['team'] ?? ''], [T.employees, v['employees'] ?? '']]);
  { // Key figures
    const p = slide(T.keyFigures); const f = projectFinancials(v);
    revenueBars(p, v, lang, { x: 40, y: 70, w: 520, h: 330, font, bold, currency: b.currency });
    let y = H - 140;
    for (const yr of f.years) { p.drawText(t(`${T.year} ${yr.year}`), { x: 600, y, size: 13, font: bold, color: INK }); y -= 18; p.drawText(t(`${T.result} : ${fmtMoney(yr.result, b.currency)}`), { x: 600, y, size: 12, font, color: yr.result < 0 ? rgb(0.7, 0.2, 0.15) : INK }); y -= 30; }
    p.drawText(t(`${T.margin} : ${v['grossMargin']} %`), { x: 600, y, size: 12, font, color: INK }); y -= 20;
    para(p, `${T.breakEven} : ${fmtMoney(f.breakEvenRevenue, b.currency)}`, { x: 600, y, width: 320, font, size: 12 });
    p.drawText(t(T.hypotheses), { x: 600, y: 60, size: 10, font, color: MUTED });
  }
  { // Funding request
    const p = slide(T.funding);
    p.drawText(t(fmtMoney(toNumber(v['amountNeeded']) ?? 0, b.currency)), { x: 56, y: H - 170, size: 40, font: bold, color: GOLD });
    p.drawText(t(opt(lang, v['fundingType'])), { x: 56, y: H - 200, size: 15, font, color: INK });
    const items = parseUseOfFunds(v['useOfFunds'] ?? ''); const total = items.reduce((s, i) => s + (i.amount ?? 0), 0);
    let y = H - 250;
    for (const it of items.slice(0, 7)) {
      p.drawText(t(`• ${it.label}`), { x: 56, y, size: 14, font, color: INK });
      if (it.amount) { const w = total ? Math.max(6, (it.amount / total) * 300) : 0; p.drawRectangle({ x: 520, y: y - 2, width: w, height: 14, color: INK }); p.drawText(t(fmtMoney(it.amount, b.currency)), { x: 530 + w, y, size: 12, font: bold, color: INK }); }
      y -= 30;
    }
    const own = toNumber(v['ownContribution']); if (own) p.drawText(t(`${T.own} : ${fmtMoney(own, b.currency)}`), { x: 56, y: 60, size: 12, font, color: MUTED });
  }
  { // Contact
    const p = pdf.addPage([W, H]); n++;
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: INK });
    p.drawText(t(T.thanks), { x: 70, y: H - 200, size: 48, font: bold, color: GOLD });
    para(p, `${b.name}\n${v['contact'] ?? ''}`, { x: 70, y: H - 240, width: W - 140, font, size: 20, color: WHITE, maxLines: 4 });
    para(p, T.disclaimer, { x: 70, y: 110, width: W - 140, font, size: 10, color: rgb(0.8, 0.8, 0.86), maxLines: 4 });
  }
  return pdf.save();
}

/** Portrait A4 page with a branded header; returns drawing helpers. */
async function a4(title: string, kicker: string, heading: string, sub: string) {
  const { pdf, font, bold } = await newPdf(title);
  const W = 595, H = 842;
  const page = () => { const p = pdf.addPage([W, H]); p.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: GOLD }); p.drawText(t('SANKOFA ONE'), { x: W - 100, y: 20, size: 8, font: bold, color: GOLD }); return p; };
  const first = page();
  first.drawRectangle({ x: 0, y: H - 150, width: W, height: 144, color: INK });
  first.drawText(t(kicker), { x: 40, y: H - 48, size: 10, font: bold, color: GOLD });
  para(first, heading, { x: 40, y: H - 60, width: W - 80, font: bold, size: 24, color: WHITE, maxLines: 2 });
  para(first, sub, { x: 40, y: H - 118, width: W - 80, font, size: 11, color: rgb(0.88, 0.88, 0.92), maxLines: 2 });
  return { pdf, font, bold, W, H, first, page };
}
function box(p: PDFPage, o: { x: number; y: number; w: number; title: string; body: string; font: PDFFont; bold: PDFFont; size?: number; maxLines?: number | undefined }): number {
  p.drawText(t(o.title.toUpperCase()), { x: o.x, y: o.y - 10, size: 9, font: o.bold, color: GOLD });
  p.drawRectangle({ x: o.x, y: o.y - 15, width: 28, height: 2, color: GOLD });
  return para(p, o.body, { x: o.x, y: o.y - 22, width: o.w, font: o.font, size: o.size ?? 10, maxLines: o.maxLines }) - 12;
}
function factsBand(p: PDFPage, facts: [string, string][], o: { x: number; y: number; w: number; font: PDFFont; bold: PDFFont }) {
  p.drawRectangle({ x: o.x, y: o.y - 58, width: o.w, height: 58, color: PAPER, borderColor: LINE, borderWidth: 1 });
  const cw = o.w / facts.length;
  facts.forEach(([k, val], i) => { p.drawText(t(k), { x: o.x + 12 + i * cw, y: o.y - 20, size: 8, font: o.font, color: MUTED }); para(p, val, { x: o.x + 12 + i * cw, y: o.y - 26, width: cw - 18, font: o.bold, size: 10, maxLines: 2 }); });
  return o.y - 74;
}

export async function buildTeaser(b: PackBusiness, v: FundingValues, lang: FundingLang, anonymous: boolean): Promise<Uint8Array> {
  const T = DOC_TEXT[lang]; const c = b.currency;
  const name = anonymous ? `${T.confidential} — ${b.activity || T.sector}` : b.name;
  const d = await a4(`${name} — Teaser`, 'TEASER', name, v['tagline'] ?? '');
  const { font, bold, W } = d; let p = d.first; const x = 40, w = W - 80;
  let y = factsBand(p, [[T.country, b.countryName], [T.stage, opt(lang, v['stage'])], [T.amount, fmtMoney(toNumber(v['amountNeeded']) ?? 0, c)], [T.type, opt(lang, v['fundingType'])]], { x, y: d.H - 170, w, font, bold });
  y = box(p, { x, y, w, title: T.opportunity, body: `${v['problem']}\n${v['solution']}`, font, bold, maxLines: 9 });
  y = box(p, { x, y, w, title: T.why, body: v['advantage'] ?? '', font, bold, maxLines: 6 });
  y = box(p, { x, y, w, title: T.model, body: v['businessModel'] ?? '', font, bold, maxLines: 5 });
  if (y < 300) { p = d.page(); y = d.H - 50; }
  const f = projectFinancials(v);
  y = box(p, { x, y, w, title: T.keyFigures, body: [...f.years.map(yr => `${T.year} ${yr.year} : ${T.revenue} ${fmtMoney(yr.revenue, c)} · ${T.result} ${fmtMoney(yr.result, c)}`), `${T.margin} : ${v['grossMargin']} % · ${T.hypotheses}`].join('\n'), font, bold });
  y = box(p, { x, y, w, title: T.use, body: parseUseOfFunds(v['useOfFunds'] ?? '').map(u => `• ${u.label}${u.amount ? ` : ${fmtMoney(u.amount, c)}` : ''}`).join('\n'), font, bold, maxLines: 8 });
  y = box(p, { x, y, w, title: T.contact, body: v['contact'] ?? '', font, bold, maxLines: 2 });
  para(p, T.disclaimer, { x, y: 70, width: w, font, size: 7.5, color: MUTED, maxLines: 4 });
  return d.pdf.save();
}

export async function buildOnePager(b: PackBusiness, v: FundingValues, lang: FundingLang): Promise<Uint8Array> {
  const T = DOC_TEXT[lang]; const c = b.currency;
  const d = await a4(`${b.name} — One pager`, 'ONE PAGER', b.name, v['tagline'] ?? '');
  const { font, bold, W, first: p } = d; const x = 40, w = W - 80, col = (w - 24) / 2;
  let y = factsBand(p, [[T.country, b.countryName], [T.activity, b.activity || '—'], [T.stage, opt(lang, v['stage'])], [T.amount, fmtMoney(toNumber(v['amountNeeded']) ?? 0, c)]], { x, y: d.H - 170, w, font, bold });
  const top = y; let yl = top, yr = top;
  yl = box(p, { x, y: yl, w: col, title: T.problem, body: v['problem'] ?? '', font, bold, size: 9, maxLines: 5 });
  yl = box(p, { x, y: yl, w: col, title: T.solution, body: v['solution'] ?? '', font, bold, size: 9, maxLines: 5 });
  yl = box(p, { x, y: yl, w: col, title: T.customers, body: v['targetCustomers'] ?? '', font, bold, size: 9, maxLines: 4 });
  yl = box(p, { x, y: yl, w: col, title: T.team, body: v['team'] ?? '', font, bold, size: 9, maxLines: 4 });
  const x2 = x + col + 24;
  yr = box(p, { x: x2, y: yr, w: col, title: T.advantage, body: v['advantage'] ?? '', font, bold, size: 9, maxLines: 5 });
  yr = box(p, { x: x2, y: yr, w: col, title: T.model, body: v['businessModel'] ?? '', font, bold, size: 9, maxLines: 4 });
  const f = projectFinancials(v);
  yr = box(p, { x: x2, y: yr, w: col, title: T.keyFigures, body: [...f.years.map(r => `${T.year} ${r.year} : ${fmtMoney(r.revenue, c)} (${T.result.toLowerCase()} ${fmtMoney(r.result, c)})`), `${T.margin} : ${v['grossMargin']} %`].join('\n'), font, bold, size: 9 });
  yr = box(p, { x: x2, y: yr, w: col, title: T.use, body: parseUseOfFunds(v['useOfFunds'] ?? '').map(u => `• ${u.label}${u.amount ? ` : ${fmtMoney(u.amount, c)}` : ''}`).join('\n'), font, bold, size: 9, maxLines: 6 });
  y = Math.min(yl, yr) - 4;
  p.drawRectangle({ x, y: y - 40, width: w, height: 40, color: INK });
  para(p, `${T.contact} : ${v['contact'] ?? ''}`, { x: x + 14, y: y - 12, width: w - 28, font: bold, size: 11, color: WHITE, maxLines: 1 });
  para(p, T.disclaimer, { x, y: 62, width: w, font, size: 7, color: MUTED, maxLines: 4 });
  return d.pdf.save();
}

const fileBase = (b: PackBusiness, label: string) => `${label} — ${b.name}`.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150);

/** Every requested document of the pack, ready to be stored. */
export async function buildFundingPack(b: PackBusiness, v: FundingValues, docs: FundingDoc[], lang: FundingLang, anonymousTeaser: boolean): Promise<PackFile[]> {
  const out: PackFile[] = [];
  for (const doc of docs) {
    if (doc === 'BUSINESS_PLAN') {
      const docx = buildBusinessPlanDocx(b, v, lang); const base = fileBase(b, 'Business plan');
      out.push({ doc, name: `${base}.docx`, mimeType: DOCX, bytes: docx });
      out.push({ doc, name: `${base}.pdf`, mimeType: 'application/pdf', bytes: await docxToPdf(docx, base, DOC_TEXT[lang].hypotheses) });
    }
    if (doc === 'PITCH_DECK') out.push({ doc, name: `${fileBase(b, 'Pitch deck')}.pdf`, mimeType: 'application/pdf', bytes: await buildPitchDeck(b, v, lang) });
    if (doc === 'TEASER') out.push({ doc, name: `${anonymousTeaser ? `Teaser — ${DOC_TEXT[lang].confidential}` : fileBase(b, 'Teaser')}.pdf`, mimeType: 'application/pdf', bytes: await buildTeaser(b, v, lang, anonymousTeaser) });
    if (doc === 'ONE_PAGER') out.push({ doc, name: `${fileBase(b, 'One pager')}.pdf`, mimeType: 'application/pdf', bytes: await buildOnePager(b, v, lang) });
  }
  return out;
}
