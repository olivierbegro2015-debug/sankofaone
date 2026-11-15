// Server-only: production, signature and countersignature of the partnership agreement (rules in partnerContract.ts).
// Files live in the private documents bucket under partner-contracts/<user>/; rows in partner_contracts are append-only.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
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

function writer(pdf: PDFDocument, font: PDFFont) {
  let page = pdf.addPage([W, H]); let y = H - M;
  const write = (value: string, size: number, f: PDFFont = font, color = INK, indent = 0) => {
    let line = ''; const lines: string[] = [];
    for (const w of clean(value).split(/\s+/)) { const c = line ? `${line} ${w}` : w; if (f.widthOfTextAtSize(c, size) > W - 2 * M - indent && line) { lines.push(line); line = w; } else line = c; }
    if (line) lines.push(line);
    for (const l of lines) { if (y < M + 40) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(l, { x: M + indent, y, size, font: f, color }); y -= size + 4.5; }
  };
  return { write, gap: (n: number) => { y -= n; }, page: () => page, y: () => y, ensure: (n: number) => { if (y < M + n) { page = pdf.addPage([W, H]); y = H - M; } } };
}

/** Renders the agreement PDF (articles, parties, signature blocks completed by the certificate pages). */
export async function renderContractPdf(c: PartnerContract, generatedAt: Date): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(c.title); pdf.setAuthor('Sankofa One · Legalis Africa'); pdf.setCreator(c.version); pdf.setCreationDate(generatedAt); pdf.setModificationDate(generatedAt);
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const w = writer(pdf, font); const fr = c.lang === 'fr';
  w.write('SANKOFA ONE · LEGALIS AFRICA', 11, bold, MUTED); w.gap(10);
  w.write(c.title.toUpperCase(), 17, bold, ACCENT); w.gap(2);
  w.write(fr ? `${c.basis === 'OHADA' ? 'Droit OHADA et droit national' : 'Droit national'} · ${c.version}` : `National law · ${c.version}`, 8.5, font, MUTED);
  w.write(`${fr ? 'Références' : 'References'} : ${c.refs}`, 8.5, font, MUTED);
  w.write(`${fr ? 'Établie automatiquement le' : 'Generated on'} ${generatedAt.toISOString().slice(0, 10)}`, 8.5, font, MUTED); w.gap(10);
  for (const [h, body] of c.parties) { w.write(h.toUpperCase(), 9.5, bold); w.write(body, 9.5); w.gap(4); }
  w.write(fr ? 'IL A ÉTÉ CONVENU CE QUI SUIT :' : 'IT IS AGREED AS FOLLOWS:', 9.5, bold); w.gap(4);
  c.sections.forEach(([h, body], i) => { w.gap(4); w.ensure(80); w.write(`${fr ? 'Article' : 'Clause'} ${i + 1} - ${h}`, 10.5, bold); w.write(body, 9.3); });
  w.gap(14); w.ensure(130); w.write(c.place, 9.3);
  w.gap(16);
  const yy = w.y();
  c.signers.forEach((s, i) => { w.page().drawText(clean(s), { x: i ? W / 2 : M, y: yy, size: 9.5, font: bold, color: INK }); w.page().drawText(clean(fr ? 'Signature électronique : voir certificat annexé' : 'Electronic signature: see attached certificate'), { x: i ? W / 2 : M, y: yy - 14, size: 8, font, color: MUTED }); });
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(clean(`${c.footer} - ${fr ? 'page' : 'page'} ${i + 1}/${pages.length}`), { x: M, y: 28, size: 7.5, font, color: MUTED }));
  return new Uint8Array(await pdf.save());
}

type Cert = { lang: 'fr' | 'en'; title: string; originalChecksum: string; role: 'PARTNER' | 'LEGALIS'; signerName: string; signerEmail: string; signerId: string; organization: string; png?: Uint8Array | undefined; at: string; legalLine: string };
/** Appends a dated signature certificate page; the previous version stays stored unchanged. */
export async function appendCertificate(original: Uint8Array, o: Cert): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(original, { updateMetadata: false });
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page: PDFPage = pdf.addPage([W, H]); let y = H - M; const fr = o.lang === 'fr';
  const line = (t: string, size = 10, f = font, color = INK) => { page.drawText(clean(t).slice(0, 120), { x: M, y, size, font: f, color }); y -= size + 8; };
  line('SANKOFA ONE', 13, bold); y -= 8;
  line(o.role === 'PARTNER' ? (fr ? 'CERTIFICAT DE SIGNATURE ÉLECTRONIQUE - PARTENAIRE' : 'ELECTRONIC SIGNATURE CERTIFICATE - PARTNER') : (fr ? 'CERTIFICAT DE CONTRESIGNATURE - LEGALIS AFRICA' : 'COUNTERSIGNATURE CERTIFICATE - LEGALIS AFRICA'), 14, bold, ACCENT); y -= 4;
  line(`${fr ? 'Document' : 'Document'} : ${o.title}`, 9.5);
  line(`${fr ? 'Empreinte SHA-256 de la version signée' : 'SHA-256 fingerprint of the signed version'} :`, 8.5, font, MUTED);
  line(o.originalChecksum.slice(0, 32), 8.5, font, MUTED); line(o.originalChecksum.slice(32), 8.5, font, MUTED); y -= 6;
  line(`${fr ? 'Signataire' : 'Signatory'} : ${o.signerName}`, 10.5, bold);
  line(o.role === 'PARTNER' ? `${fr ? 'Pour' : 'For'} ${o.organization}` : (fr ? 'Pour LEGALIS AFRICA (compte administrateur)' : 'For LEGALIS AFRICA (administrator account)'), 9.5);
  line(`${fr ? 'Compte ONE ID' : 'ONE ID account'} : ${o.signerEmail} (${o.signerId.slice(0, 8)})`, 9.5);
  line(`${fr ? 'Date et heure (UTC)' : 'Date and time (UTC)'} : ${o.at.replace('T', ' ').slice(0, 19)}`, 9.5); y -= 8;
  if (o.png) {
    const img = await pdf.embedPng(o.png); const d = img.scaleToFit(260, 110);
    page.drawRectangle({ x: M, y: y - d.height - 10, width: d.width + 20, height: d.height + 20, borderColor: LINE, borderWidth: 1 });
    page.drawImage(img, { x: M + 10, y: y - d.height, width: d.width, height: d.height }); y -= d.height + 36;
  }
  line(o.role === 'PARTNER' ? (fr ? 'Le signataire, authentifié par son compte, a lu la convention et consenti expressément à la signer.' : 'The signatory, authenticated by their account, read the agreement and expressly consented to sign it.')
    : (fr ? 'Contresignature apposée lors de la validation de l’accès partenaire, après vérification de l’agrément.' : 'Countersignature applied when the partner access was approved, after the licence was checked.'), 9);
  line(o.legalLine, 8.5, font, MUTED);
  line(fr ? 'Toute modification du document après signature est détectable par son empreinte.' : 'Any change to the document after signature is detectable through its fingerprint.', 8.5, font, MUTED);
  pdf.setModificationDate(new Date(o.at));
  return new Uint8Array(await pdf.save());
}

const legalLine = (c: PartnerContract) => c.lang === 'en' ? 'Simple electronic signature - evidence agreement, clause "Evidence and electronic signature".'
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
  const bytes = await appendCertificate(original, { lang: contract.lang, title: contract.title, originalChecksum: parent.checksum, role: kind === 'PARTNER_SIGNED' ? 'PARTNER' : 'LEGALIS', signerName: signer.name, signerEmail: signer.email, signerId: signer.id, organization: app.organization, png, at, legalLine: legalLine(contract) });
  const f = await store(db, app.user_id, bytes);
  await insert(db, { user_id: app.user_id, application_id: app.id, kind, parent_id: parent.id, fingerprint: parent.fingerprint, template_version: parent.template_version, country: parent.country, lang: parent.lang, legal_basis: parent.legal_basis, storage_path: f.path, checksum: f.checksum, size: bytes.length, signer_name: signer.name, signer_id: signer.id, signer_email: signer.email || null, signed_at: at });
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
