// Documents waiting for the client's electronic signature in the vault (browser-safe, deterministic).
// Only the filled official forms and Sankofa acts are proposed; the recap PDF and client uploads are not.
import { OFFICIAL_FORM_PREFIXES, PREPARED_ACT_PREFIX } from './documentStatus';
import type { DocumentItem } from './types';

const SIGNED_MARK = ' — signé par ';
const PREFIXES: readonly string[] = [...OFFICIAL_FORM_PREFIXES, PREPARED_ACT_PREFIX];
const base = (name: string) => name.replace(/\.pdf$/i, '');

export function isSignable(doc: Pick<DocumentItem, 'name' | 'mimeType' | 'category'>) {
  return doc.mimeType === 'application/pdf' && doc.category === 'Formalisation' && !doc.name.includes(SIGNED_MARK) && PREFIXES.some(p => doc.name.startsWith(p));
}

/** Latest version of each filled document not yet signed after it was produced. */
export function documentsToSign(documents: DocumentItem[]): DocumentItem[] {
  const latest = new Map<string, DocumentItem>();
  for (const d of documents) if (isSignable(d)) { const cur = latest.get(d.name); if (!cur || d.createdAt > cur.createdAt) latest.set(d.name, d); }
  return [...latest.values()]
    .filter(d => !documents.some(s => s.name.startsWith(base(d.name) + SIGNED_MARK) && s.createdAt >= d.createdAt))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}
