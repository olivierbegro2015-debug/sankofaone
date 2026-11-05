import PizZip from 'pizzip';
import { fillClause, REVIEW_LABEL, type ContractMeta, type ContractRequest } from './contractLibrary';
import { CONTRACT_CATALOG_VERSION, CONTRACT_CATALOG_WARNING } from './contractCatalog.data';
import { CONTRACT_CLAUSES } from './contractClauses.server';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const p = (text: string, o: { bold?: boolean; size?: number; center?: boolean; color?: string; before?: number } = {}) =>
  `<w:p><w:pPr><w:spacing w:before="${o.before ?? 0}" w:after="120"/>${o.center ? '<w:jc w:val="center"/>' : '<w:jc w:val="both"/>'}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${o.bold ? '<w:b/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.size ?? 20}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;

/** Construit un projet Word (.docx) à partir du modèle versionné. Jamais présenté comme un contrat validé. */
export function buildContractDocx(m: ContractMeta, r: ContractRequest): { content: Uint8Array; missing: string[] } {
  const missing = new Set<string>(); const body: string[] = [];
  body.push(p('PROJET CONTRACTUEL — NON VALIDÉ, NON SIGNABLE EN L’ÉTAT', { bold: true, center: true, color: 'B8860B', size: 18 }));
  body.push(p(m.title.toUpperCase(), { bold: true, center: true, size: 30, before: 120 }));
  body.push(p(`Modèle ${m.id} · ${m.reference}`, { center: true, size: 16, color: '555555' }));
  body.push(p(`${REVIEW_LABEL[m.review]} · Contrôles : ${m.risks.join(', ')}`, { size: 16, color: '555555' }));
  if (m.notes) body.push(p(`Note : ${m.notes}`, { size: 16, color: '555555' }));
  let i = 0;
  for (const c of CONTRACT_CLAUSES[m.id] ?? []) {
    if (c.feature && !r.features?.[c.feature]) continue;
    i++; body.push(p(`ARTICLE ${i} — ${c.titre.toUpperCase()}`, { bold: true, before: 200 }));
    for (const para of fillClause(c.texte, m, r.values, missing).split(/\n+/)) body.push(p(para));
  }
  body.push(p(`Fait à ${r.values['ville_signature'] ?? '[[À COMPLÉTER]]'}, en autant d’exemplaires originaux que de parties.`, { before: 240 }));
  body.push(p('Signature Partie A : ______________________          Signature Partie B : ______________________', { before: 240 }));
  body.push(p(`ANNEXES À JOINDRE : ${m.annexes.join(' ; ')}`, { size: 16, before: 240 }));
  if (missing.size) body.push(p(`CHAMPS NON RENSEIGNÉS À VÉRIFIER : ${[...missing].join(', ')}`, { size: 16, color: 'B00020' }));
  body.push(p(`${CONTRACT_CATALOG_WARNING} — Bibliothèque ${CONTRACT_CATALOG_VERSION}, générée par Sankofa One.`, { size: 14, color: '777777' }));
  const zip = new PizZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1250" w:right="1250" w:bottom="1130" w:left="1250" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return { content: zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, missing: [...missing] };
}
