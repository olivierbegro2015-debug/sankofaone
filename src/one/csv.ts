// CSV export helper (V5.1 § 12). Cells that a spreadsheet would run as a formula are neutralised.
const cell = (v: unknown): string => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Semicolon-separated (French spreadsheet default), with a BOM so accents open correctly. */
export function toCsv(header: readonly string[], rows: readonly (readonly unknown[])[]): string {
  return '\uFEFF' + [header, ...rows].map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
