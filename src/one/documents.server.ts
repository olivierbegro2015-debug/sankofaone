// Server-only: automatic document generation for SANKOFA ONE.
// Generates the formalization dossier PDF as soon as a client submits their form for review.
import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Business, RecordItem } from './types';
import { COUNTRIES, countryName } from './countries';
import { evidenceLabels } from './compliance';
import { isOhadaCountry } from './countryForms';
const PIECE_LABELS: Record<string, string> = { lessorIdDocumentId: 'Pièce d’identité du bailleur', utilityBillDocumentId: 'Facture d’eau ou d’électricité du local', seatPlanDocumentId: 'Plan de localisation', marriageDocumentId: 'Extrait d’acte de mariage', birthExtractDocumentId: 'Extrait de naissance', authorizationDocumentId: 'Autorisation préalable d’exercer', mandateDocumentId: 'Mandat signé' };
import QRCode from 'qrcode';
import { trackingToken, trackingBase } from './trackingToken.server';

/** QR code de suivi dessiné en vecteurs (pas de canvas côté serveur). */
async function drawTrackingQr(page: PDFPage, id: string, x: number, y: number, size = 64) {
  const qr = QRCode.create(trackingBase() + await trackingToken(id), { errorCorrectionLevel: 'M' });
  const n = qr.modules.size, c = size / n;
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.modules.get(r, k)) page.drawRectangle({ x: x + k * c, y: y + size - (r + 1) * c, width: c, height: c, color: rgb(0, 0, 0) });
}
import { KORA_VERSION, koraTemplate, contractError } from './kora';
import { KORA_NATIONAL_VERSION, koraNational } from './koraNational';
import { plainDigits } from './money';
import { sha256Hex as sha } from './hash';
import { signatureJurisdiction } from './signingFlow';

const INK = rgb(0.13, 0.11, 0.1);
const MUTED = rgb(0.45, 0.42, 0.38);
const ACCENT = rgb(0.75, 0.35, 0.08);
const LINE = rgb(0.88, 0.85, 0.8);

const FIELD_LABELS: Record<string, string> = {
  companyName: 'Dénomination sociale',
  legalForm: 'Forme juridique',
  activity: 'Activité principale',
  address: 'Adresse du siège',
  city: 'Ville',
  capital: 'Capital social',
  manager: 'Dirigeant(e)',
  managerId: 'Pièce d’identité du dirigeant',
  associates: 'Associés',
  duration: 'Durée de la société',
  fiscalId: 'Identifiant fiscal',
  phone: 'Téléphone',
  email: 'E-mail professionnel',
  contact: 'Contact',
  circuit: 'Circuit des actes',
  contributionType: 'Nature des apports',
  idGivenNames: 'Prénoms (pièce d’identité)',
  idSurname: 'Nom (pièce d’identité)',
  idBirthDate: 'Date de naissance',
  idNationality: 'Nationalité',
  idNumber: 'Numéro de la pièce d’identité',
  maritalStatus: 'Situation matrimoniale',
  seatCommune: 'Commune du siège',
  seatQuartier: 'Quartier',
  seatStreet: 'Rue',
  seatLot: 'Lot',
  seatIlot: 'Îlot',
  seatLandmark: 'Repère',
  seatGeocodedAddress: 'Adresse localisée',
  seatLatitude: 'Latitude du siège',
  seatLongitude: 'Longitude du siège',
  hasLandlord: 'Local loué à un bailleur',
  seatTenure: 'Occupation du local',
  lessorName: 'Nom du bailleur',
  lessorAddress: 'Adresse du bailleur',
  lessorPhone: 'Téléphone du bailleur',
  lessorIdNumber: 'Pièce d’identité du bailleur (numéro)',
  leaseStart: 'Début du bail',
  leaseDurationMonths: 'Durée du bail (mois)',
  monthlyRent: 'Loyer mensuel',
  leaseDeposit: 'Dépôt de garantie',
  premisesArea: 'Superficie du local (m²)',
  domiciliationMonths: 'Domiciliation (mois)',
  utilityProvider: 'Fournisseur de la facture du local',
  billHolder: 'Titulaire de la facture',
  billContract: 'Numéro de contrat de la facture',
  dfeRequested: 'Déclaration fiscale d’existence demandée',
};

/** Champs techniques ou internes jamais reproduits dans le dossier du client (identifiants de fichiers, empreintes, notes de l’équipe…). */
const HIDDEN_FIELD = /(DocumentId|Hash|At|By|Source|Note|Key|Consent)$|^(origin|relation|qualification|conflict|mandate|seatDeviceLatitude|seatDeviceLongitude|officialReference|depositReference|claimedReference|reviewNote|reviewPieces|reviewedBy)$/;
const VALUE_LABELS: Record<string, Record<string, string>> = {
  circuit: { ssp: 'Sous seing privé', notarie: 'Acte notarié' },
  contributionType: { numeraire: 'Apports en numéraire', nature: 'Apports en nature', mixte: 'Apports en numéraire et en nature' },
  maritalStatus: { SINGLE: 'Célibataire', MARRIED: 'Marié(e)', DIVORCED: 'Divorcé(e)', WIDOWED: 'Veuf / veuve' },
  hasLandlord: { oui: 'Oui', non: 'Non' },
  seatTenure: { PROPRIETAIRE: 'Propriétaire', HEBERGE: 'Hébergé', DOMICILIE: 'Domicilié' },
};

/** Texte compatible avec la police PDF standard : les caractères non pris en charge sont remplacés, jamais une erreur. */
export function pdfText(value: unknown): string {
  const raw = value === true ? 'Oui' : value === false ? 'Non' : Array.isArray(value) ? value.filter(v => typeof v !== 'object').join(', ') : value && typeof value === 'object' ? '' : String(value ?? '');
  return raw.replace(/[\u202f\u00a0\t\r\n]+/g, ' ').replace(/[‐-―]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\u00A0-\u00FF’‘“”«»€œŒŠšŽžŸ•–—]/gu, '?').replace(/\?{2,}/g, '?').trim();
}

/** Lignes « informations déclarées » du dossier : champs utiles seulement, libellés lisibles, montants formatés. */
export function declaredEntries(data: Record<string, unknown>, currency: string): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, value] of Object.entries(data)) {
    if (HIDDEN_FIELD.test(key) || value === '' || value === null || value === undefined || value === false) continue;
    let text = VALUE_LABELS[key]?.[String(value)] ?? pdfText(value);
    if (!text) continue;
    if (['capital', 'monthlyRent', 'leaseDeposit'].includes(key) && /^\d+$/.test(text)) text = `${plainDigits(Number(text))} ${currency === 'XOF' || currency === 'XAF' ? 'FCFA' : currency}`;
    out.push([labelFor(key), text]);
  }
  return out;
}



function labelFor(key: string): string {
  return FIELD_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
}

export async function generateFormalizationDossier(
  db: SupabaseClient<any>,
  business: Business,
  record: RecordItem,
  actorName: string,
): Promise<string> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Dossier de formalisation — ${record.title}`);
  pdf.setAuthor('SANKOFA ONE · Legalis Africa');
  pdf.setCreator('SANKOFA ONE — génération automatique');

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const newPageIfNeeded = (needed: number) => {
    if (y - needed < M + 40) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (value: string, size: number, usedFont = font, color = INK, indent = 0) => {
    const maxWidth = W - M * 2 - indent;
    const words = pdfText(value).split(/\s+/);
    let line = '';
    const lines: string[] = [];
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (usedFont.widthOfTextAtSize(candidate, size) > maxWidth && line) { lines.push(line); line = word; }
      else line = candidate;
    }
    if (line) lines.push(line);
    for (const l of lines) {
      newPageIfNeeded(size + 6);
      page.drawText(l, { x: M + indent, y, size, font: usedFont, color });
      y -= size + 5;
    }
  };
  const gap = (n: number) => { y -= n; };
  const rule = () => { newPageIfNeeded(12); page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: LINE }); gap(14); };

  // Header
  page.drawText('SANKOFA ONE', { x: M, y, size: 15, font: bold, color: INK });
  page.drawText('PAR LEGALIS AFRICA', { x: M, y: y - 15, size: 7.5, font, color: MUTED });
  page.drawText('DOSSIER DE FORMALISATION', { x: W - M - bold.widthOfTextAtSize('DOSSIER DE FORMALISATION', 10), y, size: 10, font: bold, color: ACCENT });
  y -= 42;
  rule();

  // Title block
  text(record.title, 17, bold);
  gap(2);
  text(`Référence du dossier : ${record.id}`, 9, font, MUTED);
  text(`Soumis pour revue le ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}`, 9, font, MUTED);
  gap(10);
  rule();

  // Business identity
  text('1. Identité de l’entreprise', 12, bold, ACCENT);
  gap(4);
  const identity: [string, string][] = [
    ['Entreprise', business.name],
    ['Forme juridique', business.legalForm],
    ['Activité', business.activity || '—'],
    ['Ville', business.city || '—'],
    ['Pays', countryName(business.country)],
  ];
  for (const [k, v] of identity) {
    newPageIfNeeded(16);
    page.drawText(k, { x: M, y, size: 9.5, font: bold, color: MUTED });
    page.drawText((pdfText(v) || '—').slice(0, 70), { x: M + 170, y, size: 9.5, font, color: INK });
    y -= 16;
  }
  gap(8);
  rule();

  // Form data
  text('2. Informations déclarées', 12, bold, ACCENT);
  gap(4);
  const currency = COUNTRIES.find(c => c.code === business.country)?.currency ?? 'XOF';
  // Section 1 already shows name, form and activity: identical repeats are left out of section 2.
  const shown = new Set(identity.map(([, v]) => pdfText(v).toLowerCase()));
  const entries = declaredEntries(record.data as Record<string, unknown>, currency)
    .filter(([label, value]) => !(['Dénomination sociale', 'Forme juridique', 'Activité principale'].includes(label) && shown.has(value.toLowerCase())));
  if (!entries.length) text('Aucune information complémentaire saisie.', 9.5, font, MUTED);
  for (const [label, value] of entries) {
    newPageIfNeeded(30);
    page.drawText(pdfText(label), { x: M, y, size: 9.5, font: bold, color: MUTED });
    y -= 13;
    text(value, 9.5, font, INK, 12);
    gap(4);
  }
  const attached = Object.entries(record.data as Record<string, unknown>).filter(([k, v]) => /DocumentId$/.test(k) && typeof v === 'string' && v).map(([k]) => evidenceLabels[k] ?? PIECE_LABELS[k]).filter(Boolean) as string[];
  if (attached.length) { gap(4); page.drawText('Pièces jointes au dossier', { x: M, y, size: 9.5, font: bold, color: MUTED }); y -= 13; text([...new Set(attached)].join(' · '), 9.5, font, INK, 12); gap(4); }
  gap(6);
  rule();

  // Legal notice
  text('3. Cadre et avertissements', 12, bold, ACCENT);
  gap(4);
  text(`Ce dossier est généré automatiquement à partir des informations déclarées par le client sur SANKOFA ONE pour le pays : ${countryName(business.country)}. Il constitue une préparation administrative : le dépôt officiel ${business.country === 'CI' ? 'auprès du CEPICI / RCCM' : 'auprès des autorités nationales compétentes'} reste soumis à la revue d’un professionnel habilité et à la vérification des règles nationales${isOhadaCountry(business.country) ? ' et OHADA' : ''} applicables. Aucune certification de conformité n’est délivrée par ce document.`, 9.5);
  gap(4);
  text('Les informations reproduites n’ont pas fait l’objet d’une vérification d’authenticité à ce stade.', 9.5, font, MUTED);
  gap(14);
  rule();

  // Signature block
  newPageIfNeeded(90);
  text('Déclarant', 10, bold);
  gap(2);
  // The declarant is the company's manager named in the dossier, not whoever launched the generation (staff, assistant).
  text(`Nom : ${String(record.data['manager'] || [record.data['idGivenNames'], record.data['idSurname']].filter(Boolean).join(' ') || actorName)}`, 9.5);
  text(`Date : ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}`, 9.5);
  gap(24);
  page.drawLine({ start: { x: M, y }, end: { x: M + 180, y }, thickness: 0.7, color: INK });
  y -= 12;
  text('Signature (précédée de la mention « lu et approuvé »)', 8, font, MUTED);

  const id = crypto.randomUUID();
  await drawTrackingQr(pdf.getPages()[0]!, id, W - M - 64, H - M - 110);
  // Footer on every page
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(`SANKOFA ONE · Legalis Africa — Document généré automatiquement`, { x: M, y: 30, size: 7.5, font, color: MUTED });
    p.drawText(`Page ${i + 1} / ${pages.length}`, { x: W - M - 50, y: 30, size: 7.5, font, color: MUTED });
  });

  const bytes = await pdf.save();
  const content = new Uint8Array(bytes);
  const checksum = await sha(content);
  const name = `Dossier de formalisation — ${record.title}`.slice(0, 170) + '.pdf';
  const storagePath = `${business.id}/${id}`;

  const up = await db.storage.from('documents').upload(storagePath, content, { contentType: 'application/pdf', upsert: false });
  if (up.error) throw new Error(`storage: ${up.error.message}`);

  const { data: last, error: lastErr } = await db.from('documents').select('version').eq('business_id', business.id).eq('name', name).order('version', { ascending: false }).limit(1).maybeSingle();
  if (lastErr) throw new Error(`documents: ${lastErr.message}`);
  const { error } = await db.from('documents').insert({
    id,
    business_id: business.id,
    name,
    category: 'Formalisation',
    mime_type: 'application/pdf',
    size: content.length,
    checksum,
    version: Number((last as { version?: number | null } | null)?.version ?? 0) + 1,
    storage_path: storagePath,
  });
  if (error) throw new Error(`documents: ${error.message}`);
  return id;
}

type Section = [string, string];
/** Renders a numbered-article draft PDF and stores it immutably in the vault. */
async function storeDraftPdf(db: SupabaseClient<any>, business: Business, o: DraftInput): Promise<string> {
  return (await storeDraft(db, business, o)).pdfId;
}
type DraftInput = { heading: string; title: string; refs: string; version: string; sections: Section[]; signers: string[]; category: string; footer: string; articleWord?: string; lang?: DraftLang };
type DraftLang = 'fr' | 'en' | 'pt';
/** Fixed frame wording of a draft, in the document language (national acts and contracts outside OHADA). */
const FRAME: Record<DraftLang, { locale: string; generated: string; refs: string; madeAt: (city: string) => string; status: string; article: string }> = {
  fr: { locale: 'fr-FR', generated: 'Projet généré le', refs: 'Références', madeAt: c => `Fait à ${c}, le ____________`, status: 'Statut : PROJET — NON VALIDÉ, NON SIGNABLE EN L’ÉTAT', article: 'Article' },
  en: { locale: 'en-GB', generated: 'Draft generated on', refs: 'References', madeAt: c => `Signed at ${c}, on ____________`, status: 'Status: DRAFT — NOT VALIDATED, NOT TO BE SIGNED AS IS', article: 'Clause' },
  pt: { locale: 'pt-PT', generated: 'Projeto gerado em', refs: 'Referências', madeAt: c => `Feito em ${c}, em ____________`, status: 'Estado: PROJETO — NÃO VALIDADO, NÃO ASSINÁVEL TAL COMO ESTÁ', article: 'Cláusula' },
};
/** Place of signature: never another country's capital when the city is unknown. */
const signingCity = (business: Business) => business.city || (business.country === 'CI' ? 'Abidjan' : '____________');
/** Same as storeDraftPdf, returning both files (PDF + editable Word twin). articleWord '' = section headings without numbering. */
async function storeDraft(db: SupabaseClient<any>, business: Business, o: DraftInput): Promise<{ pdfId: string; wordId: string }> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${o.heading} — ${o.title}`); pdf.setAuthor('SANKOFA ONE · Legalis Africa'); pdf.setCreator(o.version);
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56; let page = pdf.addPage([W, H]); let y = H - M;
  const clean = (x: string) => x.replace(/[’‘]/g, "'").replace(/[«»“”]/g, '"').replace(/[\u202f\u00a0]/g, ' ').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
  const write = (value: string, size: number, f = font, color = INK) => {
    let line = ''; const lines: string[] = [];
    for (const w of clean(value).split(/\s+/)) { const c = line ? `${line} ${w}` : w; if (f.widthOfTextAtSize(c, size) > W - 2 * M && line) { lines.push(line); line = w; } else line = c; }
    if (line) lines.push(line);
    for (const l of lines) { if (y < M + 50) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(l, { x: M, y, size, font: f, color }); y -= size + 5; }
  };
  page.drawText('SANKOFA ONE', { x: M, y, size: 13, font: bold, color: INK }); y -= 30;
  write(o.heading.toUpperCase(), 15, bold, ACCENT); write(o.title, 10, font, MUTED);
  const fr = FRAME[o.lang ?? 'fr'];
  write(`${fr.generated} ${new Intl.DateTimeFormat(fr.locale, { dateStyle: 'long' }).format(new Date())} · ${o.version}`, 8.5, font, MUTED); y -= 8;
  write(`${fr.refs} : ${o.refs}`, 8.5, font, MUTED); y -= 10;
  o.sections.forEach(([h, body], i) => { y -= 4; write(o.articleWord === '' ? h : `${o.articleWord ?? fr.article} ${i + 1} - ${h}`, 10.5, bold); for (const para of body.split(/\n+/)) write(para, 9.5); });
  y -= 24; write(fr.madeAt(signingCity(business)), 9.5); y -= 30;
  o.signers.forEach((sgn, i) => { if (y < M + 60) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(clean(sgn), { x: i % 2 ? W / 2 : M, y, size: 9, font: bold, color: INK }); if (i % 2) y -= 50; });
  const id = crypto.randomUUID();
  await drawTrackingQr(pdf.getPages()[0]!, id, W - M - 64, H - M - 70);
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(clean(`${o.footer} - page ${i + 1}/${pages.length}`), { x: M, y: 30, size: 7.5, font, color: MUTED }));
  const content = new Uint8Array(await pdf.save()); const checksum = await sha(content);
  const name = `${o.heading} — ${o.title}`.slice(0, 170) + '.pdf';
  // Version Word modifiable, même contenu, enregistrée à côté du PDF ; les deux fichiers partent en même temps.
  const { buildDraftDocx } = await import('./draftDocx.server');
  const docx = buildDraftDocx({ heading: o.heading, title: o.title, meta: [`${o.version} · ${fr.refs} : ${o.refs}`, fr.status], sections: o.sections,
    closing: [fr.madeAt(signingCity(business)), ...o.signers.map(s => `${s} : ______________________`)], footer: o.footer, ...(o.articleWord === undefined ? (o.lang && o.lang !== 'fr' ? { articleWord: fr.article } : {}) : { articleWord: o.articleWord }) });
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const wid = crypto.randomUUID(); const wname = name.replace(/\.pdf$/, '.docx');
  // version: placeholder, allocated by the documents_version_serial trigger.
  const store = async (fid: string, fname: string, bytes: Uint8Array, mime: string, sum: string) => {
    const up = await db.storage.from('documents').upload(`${business.id}/${fid}`, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ id: fid, business_id: business.id, name: fname, category: o.category, mime_type: mime, size: bytes.length, checksum: sum, version: 1, storage_path: `${business.id}/${fid}` });
    if (error) throw new Error(`documents: ${error.message}`);
  };
  await Promise.all([store(id, name, content, 'application/pdf', checksum), sha(docx).then(sum => store(wid, wname, docx, DOCX, sum))]);
  return { pdfId: id, wordId: wid };
}

/** Lot C1 : actes automatiques d'une modification d'entreprise (projets PDF + Word dans le coffre, jamais signés ni officiels). */
export async function generateCorporateActs(db: SupabaseClient<any>, business: Business, type: import('./corporateChange').ChangeType, answers: import('./corporateChange').ChangeAnswers, validatedNote = ''): Promise<string[]> {
  const { ACTS_BASIS, actsFor } = await import('./corporateActs');
  const { GLOBAL_ACTS_BASIS, globalActsLang } = await import('./corporateGlobal');
  const { autoActsCountry } = await import('./nationalLaw');
  const nationalLang = autoActsCountry(business.country) ? null : globalActsLang(business.country, type);
  const national = nationalLang ? { lang: nationalLang } : null;
  const acts = actsFor(type, answers, { name: business.name, legalForm: business.legalForm, country: business.country, city: business.city });
  if (!acts.length) throw new Error('no acts for this change');
  const ids: string[] = [];
  for (const a of acts) {
    const r = await storeDraft(db, business, { heading: a.heading, title: a.title, refs: validatedNote ? `${a.refs} ${validatedNote}` : a.refs, version: national ? GLOBAL_ACTS_BASIS : ACTS_BASIS, sections: a.sections, signers: a.signers, category: 'Modifications', footer: national?.lang === 'en' ? 'SANKOFA ONE draft - to complete, review and sign' : national?.lang === 'pt' ? 'Projeto SANKOFA ONE - a completar, rever e assinar' : 'Projet SANKOFA ONE - à compléter, relire et signer', articleWord: '', ...(national ? { lang: national.lang } : {}) });
    ids.push(r.pdfId, r.wordId);
  }
  return ids;
}

/** Entreprenant (mode A): versioned, non-official recap of the free OHADA activity declaration (AUDCG art. 62-63). */
export async function generateEntreprenantSummary(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string> {
  const { NATIONAL_CONFIGS, entreprenantStatus } = await import('./entrepreneurStatus');
  const d = record.data; const s = (k: string) => String(d[k] ?? '').trim() || '—';
  const q = (d['qualification'] ?? {}) as { outcome?: string; reasons?: string[]; ruleset?: string; at?: string };
  const cfg = NATIONAL_CONFIGS[business.country];
  const marital: Record<string, string> = { SINGLE: 'Célibataire', MARRIED: 'Marié(e)', OTHER: 'Autre situation' };
  const piece = (k: string, label: string) => `${label} : ${d[k] ? 'jointe au dossier Sankofa' : 'à joindre au dépôt'}`;
  return storeDraftPdf(db, business, {
    heading: 'Récapitulatif de déclaration d’activité',
    title: `Entreprenant · ${s('companyName')}`,
    refs: cfg ? `AUDCG OHADA art. 30, 62 et 63 ; ${cfg.legalBasis.filter(r => r.source === 'PRIMARY').map(r => r.ref).filter((r, i, a) => a.indexOf(r) === i).join(' ; ')}` : 'AUDCG OHADA art. 30, 62 et 63',
    version: `${String(d['summaryVersion'] ?? '')} · empreinte ${String(d['summaryHash'] ?? '').slice(0, 16)}`,
    category: 'Formalisation',
    footer: 'Document préparatoire SANKOFA ONE - ce n’est pas une déclaration officielle',
    signers: ['Le déclarant'],
    sections: [
      ['Nature du document', 'Ce récapitulatif prépare ta déclaration d’activité d’entreprenant. Il ne constitue ni une déclaration officielle, ni un numéro de déclaration, ni une autorisation d’exercer. Seule l’autorité compétente délivre l’accusé d’enregistrement et le numéro de déclaration d’activité.' + (cfg ? ` Autorité prévue : ${cfg.authority} ; document délivré : ${cfg.receiptName}.` : '')],
      ['Déclarant', `Nom et prénoms : ${s('manager')}. Contact : ${s('contact')}. Situation matrimoniale : ${marital[String(d['maritalStatus'] ?? '')] ?? 'non précisée'}.`],
      ['Activité', `Nom commercial : ${s('companyName')}. Description : ${s('activity')}. Adresse d’exercice : ${s('address')}. Pays : ${countryName(business.country)}.`],
      ['Pièces (art. 62 et 63)', [piece('identityDocumentId', 'Justificatif d’identité'), piece('residenceDocumentId', 'Certificat de résidence'), ...(d['maritalStatus'] === 'MARRIED' ? [piece('marriageDocumentId', 'Extrait d’acte de mariage')] : []), ...(d['authorizationDocumentId'] || (q as { answers?: { regulated?: string } }).answers?.regulated === 'YES' ? [piece('authorizationDocumentId', 'Autorisation préalable d’exercer')] : []), 'Extrait de casier judiciaire : dans les 75 jours suivant la déclaration'].join(' ; ') + '.'],
      ['Déclaration sur l’honneur', d['honourDeclaration'] === true ? 'Le déclarant atteste n’avoir fait l’objet d’aucune interdiction d’exercer ni d’aucune condamnation visée à l’article 10 de l’AUDCG, et certifie l’exactitude des informations fournies.' : 'Non signée.'],
      ['Orientation', `Résultat : ${q.outcome === 'POTENTIAL' ? 'statut d’entreprenant à confirmer' : 'vérification nécessaire'} (règles ${q.ruleset ?? '—'}). Motifs : ${(q.reasons ?? []).join(' ')}`],
      ['Frais', (business.country === 'CI' ? 'La déclaration est gratuite (décret n° 2017-409, art. 3 ; AUDCG art. 62).' : 'La déclaration d’activité de l’entreprenant est sans frais (AUDCG art. 62).') + ' La préparation de ce récapitulatif par SANKOFA ONE ne t’est pas facturée. Toute prestation privée facultative est proposée séparément, avec son prix, avant engagement.'],
      ['Dépôt et consentement', `Canal : ${entreprenantStatus('IN_REVIEW', d).channel}${cfg ? ` - ${cfg.officialLabel} (${cfg.officialUrl}), lien vérifié le ${cfg.verifiedAt}` : ''}. Transmission par LEGALIS AFRICA : ${d['transmissionConsent'] === true ? 'autorisée par le déclarant' : 'refusée, aucune donnée ne sera transmise'}. Aucune déclaration officielle n’est confirmée tant que l’autorité compétente n’a pas délivré son accusé d’enregistrement.`],
      ...(cfg ? [['Références vérifiées', cfg.legalBasis.filter(r => r.status === 'VERIFIED').map(r => `${r.ref} : ${r.summary}`).join(' ')], ['Points à confirmer', cfg.uncertainties.join(' ')]] as [string, string][] : []),
    ],
  });
}

/** Kora: generates the contract draft PDF from the chosen OHADA / Ivorian-law template. */
export async function generateKoraContract(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string> {
  const t = koraTemplate(record.data['template']);
  if (!t) throw new Error('kora: unknown template');
  const error = contractError(record.data, true);
  if (error) throw new Error(error);
  // Same model in every OHADA state, with that country's own statutes (koraNational.ts); never Ivorian law elsewhere.
  // Outside OHADA: neutral clauses under the country's own verified statutes, in its document language (koraGlobal.ts).
  const ctx = { business: { name: business.name, legalForm: business.legalForm, city: business.city, activity: business.activity }, d: record.data };
  const { koraGlobal } = await import('./koraGlobal');
  const global = koraGlobal(t, business.country, ctx);
  if (global) return storeDraftPdf(db, business, { heading: global.heading, title: record.title, refs: `${global.legal.join(' ; ')}.`, version: `${global.version}`, category: 'Contrats', footer: global.footer, sections: global.sections, signers: global.signers, lang: global.lang });
  const national = koraNational(t, business.country, t.clauses(ctx));
  if (!national) throw new Error('kora: model not available in this country');
  const ci = business.country === 'CI';
  return storeDraftPdf(db, business, { heading: t.id === 'CUSTOM' ? String(record.data['contractName']) : t.label, title: record.title, refs: `${national.legal.join(' ; ')}.`, version: `Modèle ${ci ? KORA_VERSION : `${KORA_VERSION} · ${KORA_NATIONAL_VERSION}`}`, category: 'Contrats', footer: 'Projet SANKOFA ONE - validation juridique avant signature',
    sections: national.sections,
    signers: ['Pour ' + business.name, 'Pour ' + String(record.data['counterparty'] ?? 'le cocontractant')] });
}

/** CEPICI pack (CDC V2, MVP EI / SARL / SAS): drafts generated from the single formalization record. */
/** Mandat de formalités confié à LEGALIS AFRICA : tâches déduites du dossier, limites écrites, à signer par le dirigeant. */
export async function generateMandate(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string> {
  const { mandateTasks, MANDATE_LIMITS } = await import('./mandate');
  const { COMPANY } = await import('./legal');
  const d = record.data; const form = String(d['legalForm'] ?? business.legalForm);
  const manager = String(d['manager'] || [d['idGivenNames'], d['idSurname']].filter(Boolean).join(' ') || '…');
  const name = String(d['companyName'] || business.name);
  return storeDraftPdf(db, business, { title: record.title, version: 'MANDAT-2026-1', footer: 'Projet préparé par SANKOFA ONE — à signer par le mandant', heading: 'Mandat de formalités', category: 'Formalisation', refs: isOhadaCountry(business.country) ? 'Code civil (mandat), art. 1984 et s. ; AUDCG (OHADA).' : `Droit national applicable au mandat — ${countryName(business.country)}.`, signers: [manager, `${COMPANY.manager}, pour ${COMPANY.name}`],
    sections: [
      ['Mandant', `${manager}, ${form === 'EI' ? 'entrepreneur individuel' : `futur dirigeant de ${name} (${form}) en formation`}.`],
      ['Mandataire', `${COMPANY.name}, ${COMPANY.form}, RCCM ${COMPANY.rccm}, ${COMPANY.seat}, représentée par ${COMPANY.manager}.`],
      ['Objet', mandateTasks(business.country, form, d).map((t, i) => `${i + 1}. ${t}`).join(' ')],
      ['Limites', MANDATE_LIMITS],
    ] });
}

export async function generateCepiciPack(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string[]> {
  const d = record.data; const form = String(d['legalForm'] ?? business.legalForm);
  const name = String(d['companyName'] || business.name), manager = String(d['manager'] || '…'), address = String(d['address'] || '…'), activity = String(d['activity'] || business.activity);
  const capital = Number(d['capital'] || 0);
  const jobs: Promise<string>[] = []; // documents produits en parallèle, ordre conservé
  const base = { title: record.title, version: 'CEPICI-CI-2026-DRAFT-1', footer: 'Projet préparatoire Sankofa - sans valeur officielle avant validation et dépôt' };
  jobs.push(storeDraftPdf(db, business, { ...base, heading: 'Déclaration sur l’honneur', category: 'Formalisation', refs: 'AUDCG (OHADA) art. 44 et 47 ; liste des pièces CEPICI.', signers: [manager],
    sections: [['Déclarant', `Je soussigné(e) ${manager}, ${form === 'EI' ? 'entrepreneur individuel' : `dirigeant de la société ${name} (${form}) en formation`}, siège : ${address}.`], ['Déclaration', 'Je déclare sur l’honneur ne faire l’objet d’aucune interdiction, déchéance ou incompatibilité d’exercer une activité commerciale ou de gérer une société, et m’engage à produire l’extrait de casier judiciaire dans un délai de 75 jours à compter de l’immatriculation.'], ['Sincérité', 'Je certifie l’exactitude des informations fournies et reconnais que toute fausse déclaration m’expose aux sanctions prévues par la loi.']] }));
  if (['SARL', 'SARLU', 'SAS', 'SASU'].includes(form)) {
    const sas = form.startsWith('SAS');
    jobs.push(storeDraftPdf(db, business, { ...base, heading: `Projet de statuts ${form}`, category: 'Formalisation', refs: `AUSCGIE (OHADA, révisé le 30/01/2014), art. ${sas ? '853-1 et s. (SAS)' : '309 et s. (SARL)'}.`, signers: sas ? ['Le Président', 'Les associés'] : ['Le Gérant', 'Les associés'],
      sections: [
        ['Forme', `Il est constitué une ${sas ? 'société par actions simplifiée' : 'société à responsabilité limitée'}${form.endsWith('U') ? ' unipersonnelle' : ''} régie par l’AUSCGIE et les présents statuts.`],
        ['Dénomination', name], ['Objet', activity], ['Siège social', address],
        ['Durée', '99 ans à compter de l’immatriculation au RCCM, sauf dissolution anticipée ou prorogation.'],
        ['Capital social', capital ? `${capital.toLocaleString('fr-FR')} FCFA, divisé en ${sas ? 'actions' : 'parts sociales'} entièrement souscrites et libérées${sas ? ' dans les conditions légales' : ''}.` : `Montant à compléter (${sas ? 'libre' : 'fixé librement par les associés'}), avec la liste des apports et la déclaration de souscription et de versement.`],
        [sas ? 'Président' : 'Gérance', `${sas ? 'La société est représentée par un Président' : 'La société est gérée par un ou plusieurs gérants'} : ${manager}, nommé(e) pour une durée indéterminée.`],
        ['Décisions collectives', sas ? 'Les statuts fixent librement les décisions relevant de la collectivité des associés, dans le respect de l’AUSCGIE.' : 'Décisions ordinaires à la majorité de plus de la moitié des parts ; décisions extraordinaires à la majorité des trois quarts des parts.'],
        ['Exercice social', 'Du 1er janvier au 31 décembre ; le premier exercice court jusqu’au 31 décembre suivant l’immatriculation.'],
        ['Formalités', `Tous pouvoirs sont donnés au porteur d’un exemplaire pour accomplir les formalités au CEPICI / RCCM.${sas ? ' Les actes relevant d’un notaire (DNSV, dépôt) sont établis par celui-ci.' : ''}`],
      ] }));
  }
  return Promise.all(jobs);
}

/**
 * Simple electronic signature (loi ivoirienne n° 2013-546 sur les transactions électroniques ; AUDCG art. 82 et s.).
 * Appends a signature certificate page with the handwritten signature image, signer identity, timestamp and the
 * SHA-256 of the original, then stores the result as a new immutable document.
 */
export async function signPdf(db: SupabaseClient<any>, business: Business, o: { original: Uint8Array; originalName: string; originalChecksum: string; signaturePng: Uint8Array; signerName: string; signerEmail: string; signerId: string; ip: string; viaLink?: boolean; outName?: string }): Promise<{ id: string; checksum: string; signedAt: string }> {
  const pdf = await PDFDocument.load(o.original, { updateMetadata: false });
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const img = await pdf.embedPng(o.signaturePng);
  const clean = (x: string) => x.replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');
  const signedAt = new Date().toISOString();
  const W = 595.28, H = 841.89, M = 56; const page = pdf.addPage([W, H]); let y = H - M;
  const line = (t: string, size = 10, f = font, color = INK) => { page.drawText(clean(t), { x: M, y, size, font: f, color }); y -= size + 8; };
  line('SANKOFA ONE', 13, bold); y -= 10;
  line('CERTIFICAT DE SIGNATURE ELECTRONIQUE', 15, bold, ACCENT); y -= 6;
  line(`Document : ${o.originalName}`.slice(0, 110), 9.5);
  line(`Empreinte SHA-256 du document original : ${o.originalChecksum.slice(0, 32)}`, 8.5, font, MUTED);
  line(`${o.originalChecksum.slice(32)}`, 8.5, font, MUTED); y -= 8;
  line(`Signataire : ${o.signerName}`, 10.5, bold);
  line(o.viaLink ? `E-mail declare : ${o.signerEmail} (lien personnel de signature ${o.signerId.slice(0, 8)})` : `Compte ONE ID : ${o.signerEmail} (${o.signerId.slice(0, 8)})`, 9.5);
  line(`Entreprise : ${business.name}`, 9.5);
  line(`Date et heure (UTC) : ${signedAt.replace('T', ' ').slice(0, 19)}`, 9.5);
  line(`Adresse réseau : ${o.ip || 'non communiquée'}`, 9.5); y -= 10;
  const dims = img.scaleToFit(260, 110);
  page.drawRectangle({ x: M, y: y - dims.height - 10, width: dims.width + 20, height: dims.height + 20, borderColor: LINE, borderWidth: 1 });
  page.drawImage(img, { x: M + 10, y: y - dims.height, width: dims.width, height: dims.height }); y -= dims.height + 40;
  line(o.viaLink ? 'Le signataire, identifie par son lien personnel a usage unique, a lu le document et consenti a le signer.' : 'Le signataire, authentifié par son compte ONE ID, a lu le document et consenti à le signer.', 9);
  if (signatureJurisdiction(business.country) === 'CI') {
    line('Signature électronique simple - loi n° 2013-546 du 30 juillet 2013 relative aux transactions', 8.5, font, MUTED);
    line('électroniques (Côte d’Ivoire). Toute modification du document après signature est détectable.', 8.5, font, MUTED);
  } else {
    line('Signature électronique simple. Portée juridique à vérifier selon la loi du pays applicable.', 8.5, font, MUTED);
    line('Toute modification du document après signature est détectable.', 8.5, font, MUTED);
  }
  // The new version's id is chosen first so its own verification QR can be printed on the certificate.
  const id = crypto.randomUUID();
  const { verificationUrl, drawVerificationQr } = await import('./verification.server');
  await drawVerificationQr(pdf, page, await verificationUrl('d', id));
  pdf.setModificationDate(new Date(signedAt));
  const content = new Uint8Array(await pdf.save()); const checksum = await sha(content);
  const base = o.originalName.replace(/\.pdf$/i, '');
  const name = (o.outName ?? `${base} — signé par ${o.signerName}`).slice(0, 170) + '.pdf';
  const storagePath = `${business.id}/${id}`;
  const up = await db.storage.from('documents').upload(storagePath, content, { contentType: 'application/pdf', upsert: false });
  if (up.error) throw new Error(`storage: ${up.error.message}`);
  const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Signés', mime_type: 'application/pdf', size: content.length, checksum, version: 1, storage_path: storagePath });
  if (error) throw new Error(`documents: ${error.message}`);
  return { id, checksum, signedAt };
}
