/** Back-office downloads: each file goes through the audited admin endpoint (scope + checksum), then is saved or zipped in the browser. */
import { request } from './api';
import type { DocumentItem } from './types';
import { zipManifest } from './dossierDocuments';

export async function fetchAdminFile(doc: Pick<DocumentItem, 'id' | 'businessId'>) {
  const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/admin/dossier-documents/${doc.businessId}/${doc.id}/download`);
  return { bytes: Uint8Array.from(atob(file.contentBase64), c => c.charCodeAt(0)), mimeType: file.mimeType };
}
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '-');
export async function downloadAdminFile(doc: DocumentItem) {
  const f = await fetchAdminFile(doc);
  saveBlob(new Blob([f.bytes], { type: f.mimeType }), doc.name);
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
/**
 * Several folders in one ZIP; 4 parallel downloads; duplicate names get a version prefix instead of overwriting.
 * Each file's SHA-256 is recomputed and compared to the vault fingerprint; a manifest (manifeste.csv) lists every file.
 */
export async function zipAdminFiles(groups: [string, DocumentItem[]][], zipName: string, onProgress: (done: number, total: number) => void, dossierLabel = '') {
  const all = groups.flatMap(([folder, docs]) => docs.map(doc => ({ folder, doc })));
  if (!all.length) return 0;
  const { default: PizZip } = await import('pizzip');
  const zip = new PizZip(); const used = new Set<string>(); let done = 0;
  const manifest: { folder: string; path: string; doc: DocumentItem }[] = [];
  onProgress(0, all.length);
  const queue = [...all];
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const f = await fetchAdminFile(next.doc);
      const clean = safeName(next.doc.name);
      let path = `${next.folder}/${clean}`;
      if (used.has(path)) path = `${next.folder}/v${next.doc.version}-${next.doc.id.slice(0, 6)}-${clean}`;
      const digest = hex(await crypto.subtle.digest('SHA-256', f.bytes));
      if (digest !== next.doc.checksum) throw new Error(`Empreinte différente pour « ${next.doc.name} » : export interrompu, aucun fichier partiel.`);
      used.add(path); zip.file(path, f.bytes); manifest.push({ folder: next.folder, path, doc: next.doc }); onProgress(++done, all.length);
    }
  }));
  manifest.sort((a, b) => a.path.localeCompare(b.path));
  zip.file('manifeste.csv', zipManifest(manifest, dossierLabel || zipName));
  saveBlob(zip.generate({ type: 'blob', compression: 'DEFLATE' }) as Blob, safeName(zipName));
  return all.length;
}
