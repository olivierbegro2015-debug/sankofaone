/** Browser-safe display pagination for long lists (CDC V5.4 §16.1). Pure helpers, tested in src/test/pagination.test.ts. */
export const PAGE_SIZE = 50;
export const pageCount = (total: number, size = PAGE_SIZE) => Math.max(1, Math.ceil(Math.max(0, total) / size));
export const clampPage = (page: number, total: number, size = PAGE_SIZE) => Math.min(Math.max(1, Math.floor(page) || 1), pageCount(total, size));
export function pageSlice<T>(items: readonly T[], page: number, size = PAGE_SIZE): T[] {
  const p = clampPage(page, items.length, size);
  return items.slice((p - 1) * size, p * size);
}
