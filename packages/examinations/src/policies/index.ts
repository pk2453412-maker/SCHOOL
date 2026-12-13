export function sanitizeSpreadsheetCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function serializeExamCsv(headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>): string {
  const encode = (cells: ReadonlyArray<string | number | boolean | null | undefined>) =>
    cells
      .map((c) => `"${sanitizeSpreadsheetCell(c).replace(/"/g, '""')}"`)
      .join(",");
  return [encode(headers), ...rows.map(encode)].join("\r\n");
}
