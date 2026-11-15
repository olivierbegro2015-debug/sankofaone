// Server-only: production, signature and countersignature of the partnership agreement (rules in partnerContract.ts).
// Files live in the private documents bucket under partner-contracts/<user>/; rows in partner_contracts are append-only.
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { drawRtl, embedArabic, hasArabic, rtlLines } from './pdfRtl.server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { contractCanonical, contractState, partnerContract, PARTNER_CONTRACT_VERSION, type ContractRow, type ContractState, type PartnerContract } from './partnerContract';

type Db = SupabaseClient<any>;
type Row = any;
export type PartnerApp = { id: string; user_id: string; profession: string; organization: string; country: string; registration_number: string; phone: string; status: string };
export type Person = { id: string; name: string; email: string };

const INK = rgb(0.13, 0.11, 0.1), MUTED = rgb(0.45, 0.42, 0.38), ACCENT = rgb(0.62, 0.42, 0.05), LINE = rgb(0.88, 0.85, 0.8);
const W = 595.28, H = 841.89, M = 56;
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
export const sha = async (input: string | Uint8Array) => hex(await crypto.subtle.digest('SHA-256', (typeof input === 'string' ? new TextEncoder().encode(input) : input) as unknown as BufferSource));
const clean = (x: string) => x.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[\u202f\u00a0]/g, ' ').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\u00A0-\u00FF«»]/g, '');
const COLS = 'id, kind, parent_id, fingerprint, created_at, signed_at, signer_name, storage_path, checksum, lang, legal_basis, country, template_version';

export const contractFor = (app: PartnerApp, person: Person): PartnerContract => partnerContract({ country: app.country, profession: app.profession, organization: app.organization, registrationNumber: app.registration_number, phone: app.phone, representative: person.name, email: person.email });

type Lang = PartnerContract['lang'];
type Fonts = { font: PDFFont; bold: PDFFont; arabic: PDFFont | null };
async function fontsFor(pdf: PDFDocument, needArabic: boolean): Promise<Fonts> {
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  return { font, bold, arabic: needArabic ? await embedArabic(pdf) : null };
}

/** Paragraph writer; `rtl` right-aligns every line (Arabic agreements), Arabic text is laid out right to left. */
function writer(pdf: PDFDocument, fonts: Fonts, rtl: boolean) {
  let page = pdf.addPage([W, H]); let y = H - M;
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
  const write = (value: string, size: number, f: PDFFont = fonts.font, color = INK, indent = 0) => {
    const max = W - 2 * M - indent;
    if (fonts.arabic && hasArabic(value)) {
      for (const l of rtlLines(value, size, f, fonts.arabic, max, clean)) {
        if (y < M + 40) newPage();
        drawRtl(page, l, W - M - indent, y, size, color, fonts.arabic, f === fonts.bold); y -= size + 7;
      }
      return;
    }
    let line = ''; const lines: string[] = [];
    for (const w of clean(value).split(/\s+/)) { const c = line ? `${line} ${w}` : w; if (f.widthOfTextAtSize(c, size) > max && line) { lines.push(line); line = w; } else line = c; }
    if (line) lines.push(line);
    for (const l of lines) {
      if (y < M + 40) newPage();
      page.drawText(l, { x: rtl ? W - M - indent - f.widthOfTextAtSize(l, size) : M + indent, y, size, font: f, color }); y -= size + 4.5;
    }
  };
  /** One short line at a fixed position (signature blocks, page footers); `x` is the start edge in reading order. */
  const at = (p: PDFPage, value: string, x: number, yy: number, size: number, f: PDFFont, color = INK) => {
    if (fonts.arabic && hasArabic(value)) { const l = rtlLines(value, size, f, fonts.arabic, W, clean)[0]; if (l) drawRtl(p, l, x, yy, size, color, fonts.arabic, f === fonts.bold); return; }
    const t = clean(value); p.drawText(t, { x: rtl ? x - f.widthOfTextAtSize(t, size) : x, y: yy, size, font: f, color });
  };
  return { write, at, gap: (n: number) => { y -= n; }, page: () => page, y: () => y, ensure: (n: number) => { if (y < M + n) newPage(); } };
}

const LABELS: Record<Lang, { ohada: string; national: string; refs: string; generated: string; agreed: string; article: (n: number, h: string) => string; sigNote: string; page: string }> = {
  fr: { ohada: 'Droit OHADA et droit national', national: 'Droit national', refs: 'Références', generated: 'Établie automatiquement le', agreed: 'IL A ÉTÉ CONVENU CE QUI SUIT :', article: (n, h) => `Article ${n} - ${h}`, sigNote: 'Signature électronique : voir certificat annexé', page: 'page' },
  en: { ohada: 'National law', national: 'National law', refs: 'References', generated: 'Generated on', agreed: 'IT IS AGREED AS FOLLOWS:', article: (n, h) => `Clause ${n} - ${h}`, sigNote: 'Electronic signature: see attached certificate', page: 'page' },
  pt: { ohada: 'Direito OHADA e direito nacional', national: 'Direito nacional', refs: 'Referências', generated: 'Elaborada automaticamente em', agreed: 'FOI ACORDADO O SEGUINTE:', article: (n, h) => `Artigo ${n}.º - ${h}`, sigNote: 'Assinatura eletrónica: ver certificado anexo', page: 'página' },
  ar: { ohada: 'القانون الوطني', national: 'القانون الوطني', refs: 'المراجع', generated: 'أُعدت تلقائياً بتاريخ', agreed: 'وقد اتُّفق على ما يلي:', article: (n, h) => `المادة ${n}، ${h}`, sigNote: 'التوقيع الإلكتروني: انظر الشهادة المرفقة', page: 'صفحة' },
};

/** Renders the agreement PDF (articles, parties, signature blocks completed by the certificate pages). */
export async function renderContractPdf(c: PartnerContract, generatedAt: Date): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(c.title); pdf.setAuthor('Sankofa One · Legalis Africa'); pdf.setCreator(c.version); pdf.setCreationDate(generatedAt); pdf.setModificationDate(generatedAt);
  const rtl = c.lang === 'ar';
  const fonts = await fontsFor(pdf, rtl || hasArabic(contractCanonical(c))); const { font, bold } = fonts;
  const w = writer(pdf, fonts, rtl); const t = LABELS[c.lang];
  w.write('SANKOFA ONE · LEGALIS AFRICA', 11, bold, MUTED); w.gap(10);
  w.write(rtl ? c.title : c.title.toUpperCase(), 17, bold, ACCENT); w.gap(2);
  w.write(`${c.basis === 'OHADA' ? t.ohada : t.national} · ${c.version}`, 8.5, font, MUTED);
  w.write(`${t.refs} : ${c.refs}`, 8.5, font, MUTED);
  w.write(`${t.generated} ${generatedAt.toISOString().slice(0, 10)}`, 8.5, font, MUTED); w.gap(10);
  for (const [h, body] of c.parties) { w.write(rtl ? h : h.toUpperCase(), 9.5, bold); w.write(body, 9.5); w.gap(4); }
  w.write(t.agreed, 9.5, bold); w.gap(4);
  c.sections.forEach(([h, body], i) => { w.gap(4); w.ensure(80); w.write(t.article(i + 1, h), 10.5, bold); w.write(body, 9.3); });
  w.gap(14); w.ensure(130); w.write(c.place, 9.3);
  w.gap(16);
  const yy = w.y();
  c.signers.forEach((s, i) => { const x = rtl ? (i ? W / 2 - 10 : W - M) : (i ? W / 2 : M); w.at(w.page(), s, x, yy, 9.5, bold); w.at(w.page(), t.sigNote, x, yy - 15, 8, font, MUTED); });
  const pages = pdf.getPages();
  pages.forEach((p, i) => w.at(p, `${c.footer} - ${t.page} ${i + 1}/${pages.length}`, rtl ? W - M : M, 28, 7.5, font, MUTED));
  return new Uint8Array(await pdf.save());
}

const CERT: Record<Lang, { partnerTitle: string; legalisTitle: string; doc: string; print: string; signer: string; for: string; forLegalis: string; account: string; at: string; consent: string; counter: string; integrity: string }> = {
  fr: { partnerTitle: 'CERTIFICAT DE SIGNATURE ÉLECTRONIQUE - PARTENAIRE', legalisTitle: 'CERTIFICAT DE CONTRESIGNATURE - LEGALIS AFRICA', doc: 'Document', print: 'Empreinte SHA-256 de la version signée', signer: 'Signataire', for: 'Pour', forLegalis: 'Pour LEGALIS AFRICA (compte administrateur)', account: 'Compte ONE ID', at: 'Date et heure (UTC)', consent: 'Le signataire, authentifié par son compte, a lu la convention et consenti expressément à la signer.', counter: 'Contresignature apposée lors de la validation de l’accès partenaire, après vérification de l’agrément.', integrity: 'Toute modification du document après signature est détectable par son empreinte.' },
  en: { partnerTitle: 'ELECTRONIC SIGNATURE CERTIFICATE - PARTNER', legalisTitle: 'COUNTERSIGNATURE CERTIFICATE - LEGALIS AFRICA', doc: 'Document', print: 'SHA-256 fingerprint of the signed version', signer: 'Signatory', for: 'For', forLegalis: 'For LEGALIS AFRICA (administrator account)', account: 'ONE ID account', at: 'Date and time (UTC)', consent: 'The signatory, authenticated by their account, read the agreement and expressly consented to sign it.', counter: 'Countersignature applied when the partner access was approved, after the licence was checked.', integrity: 'Any change to the document after signature is detectable through its fingerprint.' },
  pt: { partnerTitle: 'CERTIFICADO DE ASSINATURA ELETRÓNICA - PARCEIRO', legalisTitle: 'CERTIFICADO DE CONTRA-ASSINATURA - LEGALIS AFRICA', doc: 'Documento', print: 'Impressão digital SHA-256 da versão assinada', signer: 'Signatário', for: 'Por', forLegalis: 'Pela LEGALIS AFRICA (conta de administrador)', account: 'Conta ONE ID', at: 'Data e hora (UTC)', consent: 'O signatário, autenticado pela sua conta, leu a convenção e consentiu expressamente em assiná-la.', counter: 'Contra-assinatura aposta aquando da validação do acesso de parceiro, após verificação da licença.', integrity: 'Qualquer alteração do documento após a assinatura é detetável pela sua impressão digital.' },
  ar: { partnerTitle: 'شهادة التوقيع الإلكتروني - الشريك', legalisTitle: 'شهادة التوقيع المقابل - LEGALIS AFRICA', doc: 'الوثيقة', print: 'بصمة SHA-256 للنسخة الموقعة', signer: 'الموقّع', for: 'عن', forLegalis: 'عن LEGALIS AFRICA، حساب المسؤول', account: 'حساب ONE ID', at: 'التاريخ والوقت بالتوقيت العالمي UTC', consent: 'قرأ الموقّع، بعد مصادقته عبر حسابه، الاتفاقية ووافق صراحة على توقيعها.', counter: 'وُضع التوقيع المقابل عند اعتماد ولوج الشريك، بعد التحقق من الترخيص.', integrity: 'أي تعديل للوثيقة بعد التوقيع يمكن كشفه من خلال بصمتها.' },
};

type Cert = { lang: Lang; title: string; originalChecksum: string; role: 'PARTNER' | 'LEGALIS'; signerName: string; signerEmail: string; signerId: string; organization: string; png?: Uint8Array | undefined; at: string; legalLine: string; verifyUrl?: string };
/** Appends a dated signature certificate page; the previous version stays stored unchanged. */
export async function appendCertificate(original: Uint8Array, o: Cert): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(original, { updateMetadata: false });
  const rtl = o.lang === 'ar';
  const fonts = await fontsFor(pdf, rtl || hasArabic(`${o.title} ${o.signerName} ${o.organization}`)); const { font, bold } = fonts;
  const w = writer(pdf, fonts, rtl); const t = CERT[o.lang];
  w.write('SANKOFA ONE', 13, bold); w.gap(8);
  w.write(o.role === 'PARTNER' ? t.partnerTitle : t.legalisTitle, 14, bold, ACCENT); w.gap(4);
  w.write(`${t.doc} : ${o.title}`, 9.5); w.gap(3);
  w.write(`${t.print} :`, 8.5, font, MUTED);
  w.write(o.originalChecksum.slice(0, 32), 8.5, font, MUTED); w.write(o.originalChecksum.slice(32), 8.5, font, MUTED); w.gap(8);
  w.write(`${t.signer} : ${o.signerName}`, 10.5, bold); w.gap(3);
  w.write(o.role === 'PARTNER' ? `${t.for} ${o.organization}` : t.forLegalis, 9.5); w.gap(3);
  w.write(`${t.account} : ${o.signerEmail} (${o.signerId.slice(0, 8)})`, 9.5); w.gap(3);
  w.write(`${t.at} : ${o.at.replace('T', ' ').slice(0, 19)}`, 9.5); w.gap(10);
  if (o.png) {
    const img = await pdf.embedPng(o.png); const d = img.scaleToFit(260, 110); const page = w.page(); const top = w.y() + 9;
    const x = rtl ? W - M - d.width - 20 : M;
    page.drawRectangle({ x, y: top - d.height - 20, width: d.width + 20, height: d.height + 20, borderColor: LINE, borderWidth: 1 });
    page.drawImage(img, { x: x + 10, y: top - d.height - 10, width: d.width, height: d.height }); w.gap(d.height + 30);
  }
  w.write(o.role === 'PARTNER' ? t.consent : t.counter, 9); w.gap(3);
  w.write(o.legalLine, 8.5, font, MUTED); w.gap(3);
  w.write(t.integrity, 8.5, font, MUTED);
  if (o.verifyUrl) { const { drawVerificationQr } = await import('./verification.server'); await drawVerificationQr(pdf, w.page(), o.verifyUrl, { lang: o.lang, rtl }); }
  pdf.setModificationDate(new Date(o.at));
  return new Uint8Array(await pdf.save());
}

const legalLine = (c: PartnerContract) => c.lang === 'en' ? 'Simple electronic signature - evidence agreement, clause "Evidence and electronic signature".'
  : c.lang === 'pt' ? `Assinatura eletrónica simples - convenção sobre a prova, artigo «Prova e assinatura eletrónica»${c.basis === 'OHADA' ? ' (direito OHADA e direito nacional)' : ''}.`
  : c.lang === 'ar' ? 'توقيع إلكتروني بسيط، اتفاق على الإثبات وفق بند الإثبات والتوقيع الإلكتروني.'
  : `Signature électronique simple - convention sur la preuve, article « Preuve et signature électronique »${c.basis === 'OHADA' ? ' (droit OHADA et droit national)' : ''}.`;

async function rowsOf(db: Db, userId: string): Promise<Row[]> {
  const { data, error } = await db.from('partner_contracts').select(COLS).eq('user_id', userId).order('created_at', { ascending: true });
  if (error) throw new Error(`partner_contracts: ${error.message}`);
  return data ?? [];
}

async function store(db: Db, userId: string, bytes: Uint8Array): Promise<{ path: string; checksum: string }> {
  const path = `partner-contracts/${userId}/${crypto.randomUUID()}.pdf`;
  const up = await db.storage.from('documents').upload(path, bytes, { contentType: 'application/pdf', upsert: false });
  if (up.error) throw new Error(`storage: ${up.error.message}`);
  return { path, checksum: await sha(bytes) };
}

async function insert(db: Db, row: Record<string, unknown>) {
  const { error } = await db.from('partner_contracts').insert(row);
  // A concurrent request may have produced the same version first (unique indexes): keep that one.
  if (error && !/duplicate key|unique/i.test(error.message)) throw new Error(`partner_contracts: ${error.message}`);
}

/** Current agreement state; produces the agreement automatically when the current text has none yet. */
export async function ensureContract(db: Db, app: PartnerApp, person: Person): Promise<{ state: ContractState; contract: PartnerContract; fingerprint: string; rows: Row[] }> {
  const contract = contractFor(app, person); const fingerprint = await sha(contractCanonical(contract));
  let rows = await rowsOf(db, app.user_id);
  let state = contractState(rows as ContractRow[], fingerprint, app.status === 'APPROVED');
  if (state.status === 'NONE') {
    const bytes = await renderContractPdf(contract, new Date());
    const f = await store(db, app.user_id, bytes);
    await insert(db, { user_id: app.user_id, application_id: app.id, kind: 'DRAFT', parent_id: null, fingerprint, template_version: PARTNER_CONTRACT_VERSION, country: contract.country, lang: contract.lang, legal_basis: contract.basis, storage_path: f.path, checksum: f.checksum, size: bytes.length });
    rows = await rowsOf(db, app.user_id);
    state = contractState(rows as ContractRow[], fingerprint, app.status === 'APPROVED');
  }
  return { state, contract, fingerprint, rows };
}

/** Test mode: stamps every page so a test agreement can never pass for a real one. */
export async function markAsTest(bytes: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const page of pdf.getPages()) {
    page.drawText('MODE TEST - SANS VALEUR - NON ENREGISTRE', { x: M, y: H - 30, size: 11, font: bold, color: rgb(0.75, 0.1, 0.1) });
    page.drawText('MODE TEST', { x: 120, y: 300, size: 90, font: bold, color: rgb(0.75, 0.1, 0.1), opacity: 0.12, rotate: degrees(40) });
  }
  return pdf.save();
}

/** Status only, without producing anything (back-office listing). */
export async function stateOf(rows: Row[], app: PartnerApp, person: Person): Promise<ContractState> {
  return contractState(rows as ContractRow[], await sha(contractCanonical(contractFor(app, person))), app.status === 'APPROVED');
}

export async function download(db: Db, row: Row): Promise<Uint8Array> {
  const dl = await db.storage.from('documents').download(row.storage_path);
  if (dl.error || !dl.data) throw new Error('storage: download');
  const bytes = new Uint8Array(await dl.data.arrayBuffer());
  if ((await sha(bytes)) !== row.checksum) throw new Error('INTEGRITY');
  return bytes;
}

async function signChild(db: Db, parent: Row, app: PartnerApp, contract: PartnerContract, kind: 'PARTNER_SIGNED' | 'COUNTERSIGNED', signer: Person, png?: Uint8Array) {
  const original = await download(db, parent);
  const at = new Date().toISOString();
  const id = crypto.randomUUID();
  const { verificationUrl } = await import('./verification.server');
  const bytes = await appendCertificate(original, { verifyUrl: await verificationUrl('p', id), lang: contract.lang, title: contract.title, originalChecksum: parent.checksum, role: kind === 'PARTNER_SIGNED' ? 'PARTNER' : 'LEGALIS', signerName: signer.name, signerEmail: signer.email, signerId: signer.id, organization: app.organization, png, at, legalLine: legalLine(contract) });
  const f = await store(db, app.user_id, bytes);
  await insert(db, { id, user_id: app.user_id, application_id: app.id, kind, parent_id: parent.id, fingerprint: parent.fingerprint, template_version: parent.template_version, country: parent.country, lang: parent.lang, legal_basis: parent.legal_basis, storage_path: f.path, checksum: f.checksum, size: bytes.length, signer_name: signer.name, signer_id: signer.id, signer_email: signer.email || null, signed_at: at });
}

export async function signAsPartner(db: Db, app: PartnerApp, person: Person, signerName: string, png: Uint8Array): Promise<ContractState> {
  const { state, contract, rows } = await ensureContract(db, app, person);
  if (state.status !== 'TO_SIGN' || !state.draft) throw Object.assign(new Error(state.status === 'NONE' ? 'Convention indisponible.' : 'Ta convention est déjà signée.'), { code: 'INVALID_STATE' });
  await signChild(db, rows.find(r => r.id === state.draft!.id), app, contract, 'PARTNER_SIGNED', { ...person, name: signerName }, png);
  return (await ensureContract(db, app, person)).state;
}

export async function countersign(db: Db, app: PartnerApp, person: Person, admin: Person): Promise<ContractState> {
  const { state, contract, rows } = await ensureContract(db, app, person);
  if (state.status === 'COUNTERSIGNED') return state;
  if (state.status !== 'SIGNED' || !state.signed) throw Object.assign(new Error('Le partenaire doit d’abord signer sa convention de partenariat.'), { code: 'CONTRACT_NOT_SIGNED' });
  await signChild(db, rows.find(r => r.id === state.signed!.id), app, contract, 'COUNTERSIGNED', admin);
  return (await ensureContract(db, app, person)).state;
}

/** Light view for the partner space and the back office. */
export const summary = (s: ContractState, c: PartnerContract) => ({
  status: s.status, version: c.version, lang: c.lang, basis: c.basis, country: c.country, title: c.title, refs: c.refs,
  draftId: s.draft?.id ?? null, signedId: s.signed?.id ?? null, countersignedId: s.countersigned?.id ?? null,
  signedAt: s.signed?.signed_at ?? null, signerName: s.signed?.signer_name ?? null, countersignedAt: s.countersigned?.signed_at ?? null,
});
