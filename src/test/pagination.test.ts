import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, clampPage, pageCount, pageSlice } from '../one/pagination';

describe('display pagination for long lists', () => {
  const items = Array.from({ length: 230 }, (_, i) => i);
  it('shows 50 items per page', () => expect(PAGE_SIZE).toBe(50));
  it('230 items make 5 pages', () => expect(pageCount(230)).toBe(5));
  it('an empty list still has one page', () => expect(pageCount(0)).toBe(1));
  it('page 2 starts at the 51st item', () => expect(pageSlice(items, 2)[0]).toBe(50));
  it('the last page holds the remaining 30 items', () => expect(pageSlice(items, 5)).toHaveLength(30));
  it('out-of-range pages are clamped', () => { expect(clampPage(9, 230)).toBe(5); expect(clampPage(0, 230)).toBe(1); });
});
