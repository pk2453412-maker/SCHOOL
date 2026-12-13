export function escapeCsvFormulaCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildLmsTabulationCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const headerLine = headers.map((h) => escapeCsvFormulaCell(h)).join(",");
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvFormulaCell(cell)).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}
