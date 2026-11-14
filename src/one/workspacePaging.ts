// V6 light client-space loading: the workspace read carries only what screens compute on (records, documents,
// journal) with explicit columns; the activity history is read separately, newest first, page by page.
// Pure helpers shared by the engine and the activity screen (tested in workspacePaging.test.ts).
export const ACTIVITY_PAGE_SIZE = 50;
export const RECORD_COLUMNS = 'id, business_id, kind, title, status, data, created_at, updated_at, revision';
export const DOCUMENT_COLUMNS = 'id, business_id, name, category, mime_type, size, checksum, version, created_at';
export const JOURNAL_COLUMNS = 'id, business_id, label, date, lines, document_id, status, created_at';
export const AUDIT_COLUMNS = 'seq, id, business_id, actor, action, target_id, created_at, hash';

/** Cursor of the next activity page: null for the first page, a positive integer sequence otherwise, 'invalid' if malformed. */
export function parseBeforeSeq(raw: string | undefined): number | null | 'invalid' {
  if (raw === undefined || raw === '') return null;
  if (!/^[1-9][0-9]{0,15}$/.test(raw)) return 'invalid';
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : 'invalid';
}

/** Rows were read with limit = size + 1 (newest first); the extra row only tells whether an older page exists. */
export function activityPage<T extends { seq: number }>(rows: T[], size = ACTIVITY_PAGE_SIZE): { items: T[]; nextBefore: number | null } {
  const items = rows.slice(0, size);
  const last = items[items.length - 1];
  return { items, nextBefore: rows.length > size && last ? last.seq : null };
}
