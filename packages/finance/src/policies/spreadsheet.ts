import { deflateRawSync, inflateRawSync } from "node:zlib";

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const MAX_IMPORT_ROWS = 5000;
const MAX_ZIP_ENTRIES = 64;
const MAX_ZIP_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;

export function sanitizeSpreadsheetCell(value: string | number | boolean | bigint | null | undefined): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  if (!raw) return "";
  return FORMULA_TRIGGER.test(raw) ? `'${raw}` : raw;
}

export function stripUnsafeFormulaOnRead(value: string): { value: string; wasFormula: boolean } {
  const trimmed = value.trim();
  if (!trimmed) return { value: "", wasFormula: false };
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return { value: trimmed.replace(/^[=+\-@\t\r]+/, "'"), wasFormula: true };
  }
  return { value, wasFormula: false };
}

export function serializeFinanceCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | bigint | null | undefined>>,
): string {
  const encodeRow = (cells: ReadonlyArray<string | number | boolean | bigint | null | undefined>, sanitize: boolean) =>
    cells
      .map((cell) => {
        const text = sanitize ? sanitizeSpreadsheetCell(cell) : String(cell ?? "");
        const needsQuotes = /[",\n\r]/.test(text);
        return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
      })
      .join(",");

  return [
    encodeRow(headers, false),
    ...rows.map((row) => encodeRow(row, true)),
  ].join("\r\n");
}

export interface ParsedFinanceSheet {
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
  rejectedFormulasCount: number;
}

export function parseFinanceCsv(csvContent: string): ParsedFinanceSheet {
  const text = csvContent.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      matrix.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ""));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [], rawRows: [], rejectedFormulasCount: 0 };
  }

  const headers = nonEmpty[0]!.map((h) => h.trim());
  let rejectedFormulasCount = 0;
  const rows: Record<string, string>[] = [];
  const rawRows: string[][] = [];

  for (const r of nonEmpty.slice(1, MAX_IMPORT_ROWS + 1)) {
    const clean: string[] = [];
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i += 1) {
      const checked = stripUnsafeFormulaOnRead(r[i] ?? "");
      if (checked.wasFormula) rejectedFormulasCount += 1;
      const val = checked.value.trim();
      clean.push(val);
      const header = headers[i];
      if (header) obj[header] = val;
    }
    rawRows.push(clean);
    rows.push(obj);
  }

  return { headers, rows, rawRows, rejectedFormulasCount };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function colLettersToIndex(letters: string): number {
  let acc = 0;
  for (let i = 0; i < letters.length; i += 1) {
    acc = acc * 26 + (letters.charCodeAt(i) - 64);
  }
  return acc - 1;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i]!;
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const compressed = deflateRawSync(entry.data);
    const sum = crc32(entry.data);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, compressed);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildFinanceXlsxBuffer(
  sheetName: string,
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | bigint | null | undefined>>,
): Buffer {
  const safeName = sheetName.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Finance";
  const allRows = [
    headers.map((h) => String(h)),
    ...rows.map((r) => headers.map((_, idx) => sanitizeSpreadsheetCell(r[idx]))),
  ];

  const sheetRowsXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const cellsXml = cells
        .map((val, cIdx) => `<c r="${colIndexToLetter(cIdx)}${rowNum}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`)
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRowsXml}</sheetData></worksheet>`;
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(safeName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;

  return createStoredZip([
    { name: "[Content_Types].xml", data: Buffer.from(contentTypesXml, "utf8") },
    { name: "_rels/.rels", data: Buffer.from(rootRelsXml, "utf8") },
    { name: "xl/workbook.xml", data: Buffer.from(workbookXml, "utf8") },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(workbookRelsXml, "utf8") },
    { name: "xl/worksheets/sheet1.xml", data: Buffer.from(worksheetXml, "utf8") },
  ]);
}

export function parseFinanceXlsxBuffer(buffer: Buffer): ParsedFinanceSheet {
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65558); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Invalid XLSX archive.");
  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (entryCount > MAX_ZIP_ENTRIES) throw new Error("Too many XLSX zip entries.");

  const files = new Map<string, Buffer>();
  let cursor = cdOffset;
  let totalSize = 0;

  for (let i = 0; i < entryCount; i += 1) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLen).toString("utf8");
    cursor += 46 + nameLen + extraLen + commentLen;

    totalSize += uncompressedSize;
    if (totalSize > MAX_ZIP_UNCOMPRESSED_BYTES) throw new Error("XLSX exceeds safe uncompressed size.");
    const lNameLen = buffer.readUInt16LE(localOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const slice = buffer.subarray(dataStart, dataStart + compressedSize);
    if (method === 0) files.set(name, Buffer.from(slice));
    else if (method === 8) files.set(name, inflateRawSync(slice, { maxOutputLength: MAX_ZIP_UNCOMPRESSED_BYTES }));
    else throw new Error(`Unsupported XLSX compression method ${method}`);
  }

  const sharedStringsXml = files.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    for (const m of sharedStringsXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      const inner = m[1] ?? "";
      const text = [...inner.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g)].map((x) => unescapeXml(x[1] ?? "")).join("");
      sharedStrings.push(text);
    }
  }

  const sheetXml =
    files.get("xl/worksheets/sheet1.xml")?.toString("utf8") ??
    [...files.entries()].find(([k]) => k.startsWith("xl/worksheets/") && k.endsWith(".xml"))?.[1].toString("utf8");
  if (!sheetXml) throw new Error("Worksheet XML missing from XLSX.");

  const matrix: string[][] = [];
  let rejectedFormulasCount = 0;

  for (const rowMatch of [...sheetXml.matchAll(/<row(?:\s+[^>]*)?>([\s\S]*?)<\/row>/g)].slice(0, MAX_IMPORT_ROWS + 1)) {
    const parsedRow: string[] = [];
    for (const cMatch of [...(rowMatch[1] ?? "").matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)]) {
      const attrs = cMatch[1] ?? "";
      const body = cMatch[2] ?? "";
      const refMatch = attrs.match(/r="([A-Z]+)\d+"/);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]!) : parsedRow.length;
      const cellType = attrs.match(/\bt="([^"]+)"/)?.[1] ?? "";
      if (/<f(?:\s+[^>]*)?>[\s\S]*?<\/f>/.test(body)) {
        rejectedFormulasCount += 1;
        parsedRow[colIdx] = "";
        continue;
      }
      let val = "";
      if (cellType === "s") {
        const sIdx = Number(body.match(/<v>(\d+)<\/v>/)?.[1] ?? "-1");
        val = sIdx >= 0 ? (sharedStrings[sIdx] ?? "") : "";
      } else if (cellType === "inlineStr") {
        val = [...body.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g)].map((x) => unescapeXml(x[1] ?? "")).join("");
      } else {
        val = unescapeXml(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
      }
      const checked = stripUnsafeFormulaOnRead(val);
      if (checked.wasFormula) {
        rejectedFormulasCount += 1;
        parsedRow[colIdx] = "";
      } else {
        parsedRow[colIdx] = checked.value.trim();
      }
    }
    if (parsedRow.some((v) => v && v.trim() !== "")) matrix.push(parsedRow);
  }

  if (matrix.length === 0) return { headers: [], rows: [], rawRows: [], rejectedFormulasCount };
  const headers = matrix[0]!.map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  const rawRows: string[][] = [];
  for (const r of matrix.slice(1, MAX_IMPORT_ROWS + 1)) {
    const clean: string[] = [];
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i += 1) {
      const v = r[i] ?? "";
      clean.push(v);
      const h = headers[i];
      if (h) obj[h] = v;
    }
    rawRows.push(clean);
    rows.push(obj);
  }
  return { headers, rows, rawRows, rejectedFormulasCount };
}
