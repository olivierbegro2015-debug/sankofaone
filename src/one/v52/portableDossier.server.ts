// V5.2 § 5.4 — portable dossier: a versioned archive of a formalization dossier (manifest, company, persons, document
// index with SHA-256, PreCheck report and the original pieces). Exporting never changes the dossier status (AT-15).
import PizZip from 'pizzip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PRECHECK_NOTICE, SEVERITY_LABEL, STATE_LABEL, type PrecheckResult } from './precheck';

export const PORTABLE_SCHEMA = 'sankofa.v5.2';
export const MAX_EXPORT_BYTES = 25 * 1024 * 1024;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

const sha256 = async (bytes: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))].map(b => b.toString(16).padStart(2, '0')).join('');
/** pdf-lib standard fonts only encode WinAnsi: keep Latin text, replace the rest. */
const winAnsi = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D«»]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?');
const safeName = (s: string) => s.normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').slice(0, 100) || 'piece';

/** Document ids linked to the dossier (every *DocumentId field), never the rest of the company's vault. */
export const linkedDocumentIds = (data: Record<string, unknown>) => [...new Set(Object.entries(data).filter(([k, v]) => /DocumentId$/.test(k) && typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)).map(([, v]) => v as string))];

export async function precheckPdf(business: Row, record: Row, result: PrecheckResult, generatedAt: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]); let y = 790;
  const line = (text: string, size = 10, f = font) => {
    for (const chunk of wrap(winAnsi(text), size, f)) {
      if (y < 60) { page = pdf.addPage([595, 842]); y = 790; }
      page.drawText(chunk, { x: 50, y, size, font: f, color: rgb(0.1, 0.1, 0.1) }); y -= size + 5;
    }
  };
  const wrap = (t: string, size: number, f: typeof font) => { const out: string[] = []; let cur = ''; for (const w of t.split(' ')) { const next = cur ? `${cur} ${w}` : w; if (f.widthOfTextAtSize(next, size) > 495) { if (cur) out.push(cur); cur = w; } else cur = next; } if (cur) out.push(cur); return out.length ? out : ['']; };
  line('Rapport PreCheck - SANKOFA ONE', 16, bold); y -= 6;
  line(PRECHECK_NOTICE, 9);
  y -= 6;
  line(`Entreprise : ${business.name} (${business.country}, ${business.legal_form})`);
  line(`Dossier : ${record.title} - ${record.id}`);
  line(`Règles : ${result.version} - généré le ${generatedAt}`);
  line(`Résultat interne : ${STATE_LABEL[result.state]}`, 11, bold); y -= 4;
  line('Éléments satisfaits', 11, bold); for (const s of result.satisfied) line(`+ ${s}`);
  y -= 4; line('À corriger', 11, bold); for (const a of result.anomalies.filter(x => x.zone === 'FIX')) line(`- [${SEVERITY_LABEL[a.severity]}] ${a.message} ${a.fix} (${a.ruleId})`);
  y -= 4; line('À vérifier par une personne', 11, bold); for (const a of result.anomalies.filter(x => x.zone === 'MANUAL')) line(`- [${SEVERITY_LABEL[a.severity]}] ${a.message} ${a.fix} (${a.ruleId})`);
  return pdf.save();
}

export async function buildPortableDossier(db: any, business: Row, record: Row, result: PrecheckResult) {
  const generatedAt = new Date().toISOString();
  const ids = linkedDocumentIds(record.data ?? {});
  const docs: Row[] = ids.length ? ((await db.from('documents').select('*').eq('business_id', business.id).in('id', ids)).data ?? []) : [];
  const zip = new PizZip();
  const index: Row[] = [];
  let total = 0;
  for (const d of docs) {
    total += Number(d.size ?? 0);
    if (total > MAX_EXPORT_BYTES) throw Object.assign(new Error('Dossier trop volumineux pour une archive (25 Mo maximum).'), { code: 'TOO_LARGE' });
    const dl = await db.storage.from('documents').download(d.storage_path);
    if (dl.error || !dl.data) throw Object.assign(new Error(`Pièce illisible : ${d.name}`), { code: 'INVALID_EVIDENCE' });
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    const hash = await sha256(bytes);
    if (hash !== d.checksum) throw Object.assign(new Error(`Intégrité non confirmée : ${d.name}`), { code: 'INVALID_EVIDENCE' });
    const path = `pieces/${String(d.id).slice(0, 8)}_${safeName(d.name)}`;
    zip.file(path, bytes);
    const field = Object.entries(record.data ?? {}).find(([k, v]) => /DocumentId$/.test(k) && v === d.id)?.[0] ?? null;
    index.push({ doc_id: d.id, path, name: d.name, piece: field, category: d.category, mime_type: d.mime_type, size: d.size, sha256: hash, version: d.version, upload_timestamp: d.created_at, origin: d.category === 'Formalisation' ? 'SANKOFA_DRAFT' : 'CLIENT_ORIGINAL', status: 'NOT_OFFICIAL' });
  }
  const data = record.data ?? {};
  const company = { name: data.companyName ?? business.name, country: business.country, legalForm: business.legal_form, city: business.city ?? null, activity: data.activity ?? business.activity ?? null, address: data.address ?? null, capital: data.capital ?? null };
  const persons = { manager: data.manager ?? null, associates: Array.isArray(data.associates) ? data.associates : [] };
  const report = { ...result, notice: PRECHECK_NOTICE, generatedAt };
  const pdf = await precheckPdf(business, record, result, generatedAt);
  const files: Record<string, Uint8Array | string> = {
    'company.json': JSON.stringify(company, null, 2), 'persons.json': JSON.stringify(persons, null, 2),
    'document-index.json': JSON.stringify(index, null, 2), 'precheck-report.json': JSON.stringify(report, null, 2), 'precheck-report.pdf': pdf,
  };
  const inventory: Row[] = [];
  for (const [name, content] of Object.entries(files)) {
    zip.file(name, content);
    inventory.push({ path: name, sha256: await sha256(typeof content === 'string' ? new TextEncoder().encode(content) : content) });
  }
  const manifest = {
    schemaVersion: PORTABLE_SCHEMA, generatedAt, businessId: business.id, dossierId: record.id, country: business.country,
    status: { sankofa: record.status, precheck: result.state, official: false },
    notice: 'Dossier préparé par SANKOFA ONE. Ce n’est ni un dépôt officiel, ni un acte officiel, ni une validation du CEPICI ou d’une autorité.',
    files: [...inventory, ...index.map(i => ({ path: i.path, sha256: i.sha256 }))],
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  const out = zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
  let bin = ''; for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode(...out.subarray(i, i + 0x8000));
  return { filename: `dossier-sankofa-${safeName(String(company.name))}-${generatedAt.slice(0, 10)}.zip`, base64: btoa(bin), manifest };
}
