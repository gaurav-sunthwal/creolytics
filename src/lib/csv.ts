/** Quotes every cell. A leading = + - @ is escaped so a spreadsheet can't run it as a formula. */
export function toCsv(rows: string[][]) {
  return rows.map((r) => r.map((cell) => `"${(/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
}
