/** A value to write into a CSV cell. Use num() for trusted numeric text like "-5.00". */
export type Cell = string | number | Date | null | undefined | { n: string };
export const num = (v: string | number): Cell => ({ n: String(v) });

// A cell that STARTS with one of these is executed as a formula by Excel/Sheets.
// Borrowers type their own names and purposes, so a name like "=HYPERLINK(...)" is an attack on whoever opens the export.
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(c: Cell): string {
  if (c === null || c === undefined) return '';
  let s: string;
  if (typeof c === 'number') s = String(c);
  else if (c instanceof Date) s = c.toISOString();
  else if (typeof c === 'object') return c.n;
  else s = FORMULA_START.test(c) ? `'${c}` : c;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** UTF-8 with a BOM so Excel shows accents and non-Latin names correctly. */
export const toCsv = (headers: string[], rows: Cell[][]): string =>
  '\uFEFF' + [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
