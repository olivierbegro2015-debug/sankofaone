/** The data API returns at most 1000 rows per request: read page by page (stable order required) up to a cap. */
export async function readPages<T>(page: (from: number, to: number) => PromiseLike<T[]>, cap = 50000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const rows = (await page(from, Math.min(from + 999, cap - 1))) ?? [];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}
