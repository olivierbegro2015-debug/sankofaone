// Formalization of an association, ONG or foundation in Côte d'Ivoire: the OSC kit forms are filled
// from the dossier only (no invented value) and stored like every formalization document.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Business, RecordItem } from './types';
import { oscDocuments, type OscCategory } from './osc';

export const OSC_FORM_PREFIX = 'Formulaire OSC';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Dossier legal form → OSC kit category (only forms the dossier can express). */
export const OSC_CATEGORY_BY_FORM: Record<string, OscCategory> = { ASSOCIATION: 'association', ONG: 'ong_nationale', FONDATION: 'fondation_entreprise' };

async function sha(bytes: Uint8Array) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource)), b => b.toString(16).padStart(2, '0')).join(''); }
const str = (v: unknown) => typeof v === 'string' && v.trim() ? v.trim() : undefined;

/** Values of the OSC models taken from the dossier; anything not declared stays « ____ ». */
export function oscValues(business: Business, record: RecordItem): Record<string, unknown> {
  const d = record.data as Record<string, unknown>;
  const contact = str(d['contact']) ?? '';
  const email = contact.match(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/)?.[0];
  const phone = contact.replace(email ?? '', '').replace(/[,;/]+/g, ' ').trim() || undefined;
  const manager = str(d['manager']);
  return {
    denomination: str(d['companyName']) ?? business.name, objet: str(d['activity']) ?? business.activity,
    adresse_siege: str(d['address']), telephone: phone, email,
    nom_signataire: manager, convocateur: manager,
    composition_executif: manager, lieu_signature: str(d['city']) ?? business.city,
  };
}

export async function generateOscFormalization(db: SupabaseClient<any>, business: Business, record: RecordItem): Promise<string[]> {
  const d = record.data as Record<string, unknown>;
  const category = OSC_CATEGORY_BY_FORM[String(d['legalForm'] ?? business.legalForm)];
  if (!category || business.country !== 'CI') return [];
  const { OSC_TEMPLATES } = await import('./oscTemplates.server');
  const { fillDocx, fromBase64 } = await import('./libraryPack.server');
  const { docxToPdf } = await import('./docxPdf.server');
  const values = oscValues(business, record);
  const store = async (name: string, bytes: Uint8Array, mime: string) => {
    const id = crypto.randomUUID(); const storagePath = `${business.id}/${id}`;
    const up = await db.storage.from('documents').upload(storagePath, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new Error(`storage: ${up.error.message}`);
    const { error } = await db.from('documents').insert({ id, business_id: business.id, name, category: 'Formalisation', mime_type: mime, size: bytes.length, checksum: await sha(bytes), version: 1, storage_path: storagePath });
    if (error) throw new Error(`documents: ${error.message}`);
    return id;
  };
  const groups = await Promise.all(oscDocuments(category).generate.map(async ({ code, title }) => {
    const t = OSC_TEMPLATES[code]; if (!t) return [];
    const { content } = fillDocx(fromBase64(t.b64), values);
    const base = `${OSC_FORM_PREFIX} — ${title} — ${record.title}`.slice(0, 170);
    const pdf = await docxToPdf(content, base, 'Formulaire OSC rempli par Sankofa One — à signer avant dépôt');
    return Promise.all([store(`${base}.docx`, content, DOCX), store(`${base}.pdf`, pdf, 'application/pdf')]);
  }));
  return groups.flat();
}
