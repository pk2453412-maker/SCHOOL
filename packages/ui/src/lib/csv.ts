export interface CsvColumn<TData> {
  id: string;
  header: string;
  value(row: TData): string | number | boolean | Date | null | undefined;
}

function protectSpreadsheetFormula(value: string) {
  return /^[\t\r\n ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function encodeCell(value: string | number | boolean | Date | null | undefined) {
  const text = value instanceof Date ? value.toISOString() : value == null ? "" : String(value);
  return `"${protectSpreadsheetFormula(text).replace(/"/g, '""')}"`;
}

export function createCsvContent<TData>(rows: TData[], columns: CsvColumn<TData>[]): string {
  if (columns.length === 0) {
    throw new Error("CSV export requires at least one column");
  }

  const header = columns.map((column) => encodeCell(column.header)).join(",");
  const records = rows.map((row) => columns.map((column) => encodeCell(column.value(row))).join(","));
  return [header, ...records].join("\r\n");
}

export function downloadCsv<TData>(
  rows: TData[],
  columns: CsvColumn<TData>[],
  filename: string,
): void {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") {
    throw new Error("CSV downloads are only available in a browser");
  }

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "") || "export";
  const downloadName = safeFilename.toLowerCase().endsWith(".csv") ? safeFilename : `${safeFilename}.csv`;
  const blob = new Blob(["\uFEFF", createCsvContent(rows, columns)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = downloadName;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
