// Applies localizeLegalText to Word models paragraph by paragraph (before any client value is filled in, so
// client data is never rewritten). Untouched paragraphs keep their exact layout.
import PizZip from 'pizzip';
import { localizeLegalText, residualIvorian } from './nationalLaw';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function localizeXml(xml: string, code: string, pre: (t: string) => string = t => t): { xml: string; text: string } {
  const texts: string[] = [];
  const out = xml.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, para => {
    const runs = [...para.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)];
    if (!runs.length) return para;
    const full = runs.map(r => unesc(r[1]!)).join('');
    const next = localizeLegalText(pre(full), code);
    texts.push(next);
    if (next === full) return para;
    let i = 0;
    return para.replace(/<w:t(?: [^>]*)?>[\s\S]*?<\/w:t>/g, () => (i++ === 0 ? `<w:t xml:space="preserve">${esc(next)}</w:t>` : '<w:t></w:t>'));
  });
  return { xml: out, text: texts.join('\n') };
}

const PARTS = /^word\/(document|header\d*|footer\d*)\.xml$/;

/** Localized Word model and the Ivorian-only content still present (non-empty = withhold for this country). */
export function localizeDocx(bytes: Uint8Array, code: string, pre?: (t: string) => string): { content: Uint8Array; residual: string[] } {
  if (code.toUpperCase() === 'CI') return { content: bytes, residual: [] };
  const zip = new PizZip(bytes); const all: string[] = [];
  for (const f of Object.keys(zip.files).filter(f => PARTS.test(f))) {
    const { xml, text } = localizeXml(zip.file(f)!.asText(), code, pre);
    zip.file(f, xml); all.push(text);
  }
  return { content: zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array, residual: residualIvorian(all.join('\n'), code) };
}
