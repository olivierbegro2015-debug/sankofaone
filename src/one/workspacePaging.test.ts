import { describe, expect, it } from 'vitest';
import { ACTIVITY_PAGE_SIZE, DOCUMENT_COLUMNS, activityPage, parseBeforeSeq } from './workspacePaging';

describe('activity history pages', () => {
  it('pages of 50 events', () => expect(ACTIVITY_PAGE_SIZE).toBe(50));
  it('first page has no cursor; malformed cursors are refused', () => {
    expect(parseBeforeSeq(undefined)).toBeNull();
    expect(parseBeforeSeq('120')).toBe(120);
    expect(parseBeforeSeq('0')).toBe('invalid');
    expect(parseBeforeSeq('12;drop')).toBe('invalid');
    expect(parseBeforeSeq('-5')).toBe('invalid');
  });
  it('returns the oldest seq of the page as next cursor only when more rows exist', () => {
    const rows = Array.from({ length: 51 }, (_, i) => ({ seq: 200 - i }));
    const page = activityPage(rows);
    expect(page.items).toHaveLength(50);
    expect(page.nextBefore).toBe(151);
    expect(activityPage(rows.slice(0, 50)).nextBefore).toBeNull();
  });
  it('never sends the private storage path of documents', () => {
    expect(DOCUMENT_COLUMNS).not.toContain('storage_path');
  });
});
