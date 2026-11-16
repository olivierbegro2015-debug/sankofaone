import PizZip from 'pizzip';
import { CONTRACT_BODIES, CONTRACT_SHELL_B64 } from './contractTemplates.server';
import { fromBase64 } from './libraryPack.server';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const para = (style: string, text: string, rtl = false) => rtl
  ? `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}<w:bidi/><w:jc w:val="${style === 'Title' ? 'center' : 'right'}"/></w:pPr><w:r><w:rPr><w:rtl/><w:rFonts w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`
  : `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;

/** Version Word modifiable d'un projet à articles (même contenu que le PDF), dans la mise en page de la bibliothèque contractuelle. */
export function buildDraftDocx(o: { heading: string; title: string; meta: string[]; sections: [string, string][]; closing: string[]; footer: string; articleWord?: string; rtl?: boolean; pageHeader?: string; pageFooter?: string }): Uint8Array {
  const ref = CONTRACT_BODIES['COM01']!;
  const start = ref.indexOf('<w:body>') + 8; const end = ref.lastIndexOf('<w:sectPr');
  const body = [
    para('Title', o.heading, o.rtl), para('LegalInfo', o.title, o.rtl), ...o.meta.map(m => para('LegalInfo', m, o.rtl)),
    ...o.sections.flatMap(([h, b], i) => [para('Heading2', o.articleWord === '' ? (o.rtl ? h : h.toUpperCase()) : `${o.articleWord ?? 'ARTICLE'} ${i + 1} — ${o.rtl ? h : h.toUpperCase()}`, o.rtl), ...b.split(/\n+/).map(t => para('', t, o.rtl))]),
    ...o.closing.map(t => para('', t, o.rtl)), para('LegalInfo', o.footer, o.rtl),
  ].join('');
  const zip = new PizZip(fromBase64(CONTRACT_SHELL_B64));
  zip.file('word/document.xml', ref.slice(0, start) + body + ref.slice(end));
  // The shell's running header/footer name the Ivorian library; callers outside Côte d'Ivoire pass their own text.
  for (const [part, text] of [['word/header1.xml', o.pageHeader], ['word/footer1.xml', o.pageFooter]] as const) {
    const f = text && zip.file(part); if (!f) continue;
    let i = 0;
    zip.file(part, f.asText().replace(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>/g, () => (i++ === 0 ? `<w:t xml:space="preserve">${esc(text)}</w:t>` : '<w:t></w:t>')));
  }
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}
