import PizZip from 'pizzip';
import { CONTRACT_BODIES, CONTRACT_SHELL_B64 } from './contractTemplates.server';
import { fromBase64 } from './libraryPack.server';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const para = (style: string, text: string) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;

/** Version Word modifiable d'un projet à articles (même contenu que le PDF), dans la mise en page de la bibliothèque contractuelle. */
export function buildDraftDocx(o: { heading: string; title: string; meta: string[]; sections: [string, string][]; closing: string[]; footer: string; articleWord?: string }): Uint8Array {
  const ref = CONTRACT_BODIES['COM01']!;
  const start = ref.indexOf('<w:body>') + 8; const end = ref.lastIndexOf('<w:sectPr');
  const body = [
    para('Title', o.heading), para('LegalInfo', o.title), ...o.meta.map(m => para('LegalInfo', m)),
    ...o.sections.flatMap(([h, b], i) => [para('Heading2', `${o.articleWord ?? 'ARTICLE'} ${i + 1} — ${h.toUpperCase()}`), ...b.split(/\n+/).map(t => para('', t))]),
    ...o.closing.map(t => para('', t)), para('LegalInfo', o.footer),
  ].join('');
  const zip = new PizZip(fromBase64(CONTRACT_SHELL_B64));
  zip.file('word/document.xml', ref.slice(0, start) + body + ref.slice(end));
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}
