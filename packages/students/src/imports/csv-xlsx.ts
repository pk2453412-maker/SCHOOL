import { inflateRawSync } from "node:zlib";
import { sanitizeSpreadsheetCell } from "../policies/index";

export const STANDARD_STUDENT_IMPORT_COLUMNS = [
  "admission_number",
  "first_name",
  "middle_name",
  "last_name",
  "date_of_birth",
  "gender",
  "admission_date",
  "branch_code",
  "academic_session",
  "class",
  "section",
  "roll_number",
  "guardian_name",
  "guardian_relationship",
  "guardian_phone",
  "guardian_email",
  "address",
  "city",
  "state",
  "postal_code",
  "student_status",
] as const;

export type StandardImportColumnKey = (typeof STANDARD_STUDENT_IMPORT_COLUMNS)[number];

export interface ParsedTabularSheet {
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
  rejectedFormulasCount: number;
}

const MAX_IMPORT_ROWS = 5000;
const MAX_ZIP_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;

function stripUnsafeFormulaOnRead(raw: string): { value: string; wasFormula: boolean } {
  const trimmed = raw.trim();
  if (/^[=+\-@\t\r]/.test(trimmed) && (trimmed.startsWith("=") || trimmed.startsWith("@"))) {
    // Never execute spreadsheet formulas on import; neutralize cleanly or reject
    return { value: trimmed.replace(/^[']+/, ""), wasFormula: true };
  }
  return { value: raw, wasFormula: false };
}

/**
 * RFC-4180 compliant CSV parser preserving leading zeros (e.g. "000123", "+0123")
 * and neutralizing formula payloads.
 */
export function parseCsvTable(csvContent: string): ParsedTabularSheet {
  const clean = csvContent.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i += 1;
      row.push(cell);
      if (row.some((v) => v.trim() !== "")) records.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((v) => v.trim() !== "")) records.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((v) => v.trim() !== "")) records.push(row);
  }

  if (records.length === 0) {
    return { headers: [], rows: [], rawRows: [], rejectedFormulasCount: 0 };
  }

  const headers = records[0]!.map((h) => h.trim());
  const dataRows = records.slice(1, MAX_IMPORT_ROWS + 1);
  let rejectedFormulasCount = 0;

  const mapped: Record<string, string>[] = [];
  const rawRows: string[][] = [];

  for (const r of dataRows) {
    const cleanRow: string[] = [];
    const obj: Record<string, string> = {};
    for (let idx = 0; idx < headers.length; idx += 1) {
      const header = headers[idx]!;
      const rawCell = (r[idx] ?? "").trim();
      const checked = stripUnsafeFormulaOnRead(rawCell);
      if (checked.wasFormula) rejectedFormulasCount += 1;
      const finalVal = checked.wasFormula ? "" : checked.value;
      cleanRow.push(finalVal);
      if (header) obj[header] = finalVal;
    }
    rawRows.push(cleanRow);
    mapped.push(obj);
  }

  return { headers, rows: mapped, rawRows, rejectedFormulasCount };
}

export function serializeCsvTable(headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>): string {
  const escapeCsvField = (raw: string | number | boolean | null | undefined): string => {
    const safe = sanitizeSpreadsheetCell(raw);
    const mustQuote = safe.includes(",") || safe.includes('"') || safe.includes("\n") || safe.includes("\r");
    if (!mustQuote) return safe;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map((h) => escapeCsvField(h)).join(","),
    ...rows.map((r) => headers.map((_, i) => escapeCsvField(r[i])).join(",")),
  ];
  return lines.join("\r\n");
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
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function colLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries: ReadonlyArray<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8); // STORE
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(entry.data.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, entry.data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(entry.data.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + entry.data.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  if (buffer.length < 22) throw new Error("Invalid XLSX archive (file too small).");
  // Locate End of Central Directory (last 64KB)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let pos = buffer.length - 22; pos >= minOffset; pos -= 1) {
    if (buffer.readUInt32LE(pos) === 0x06054b50) {
      eocdOffset = pos;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("Corrupted XLSX archive: EOCD signature missing.");

  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const files = new Map<string, Buffer>();
  let totalUncompressed = 0;

  let cursor = cdOffset;
  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error("Corrupted XLSX central directory.");
    }
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLen).toString("utf8");

    cursor += 46 + nameLen + extraLen + commentLen;

    // Reject macro files (.bin/.vba) explicitly
    if (name.toLowerCase().endsWith(".bin") || name.toLowerCase().includes("vbaproject")) {
      throw new Error("Macro-enabled spreadsheets are not permitted.");
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error("Spreadsheet archive exceeds maximum safe uncompressed size.");
    }

    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error("Corrupted XLSX local entry header.");
    }
    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = buffer.subarray(dataStart, dataStart + compressedSize);

    if (method === 0) {
      files.set(name, Buffer.from(rawSlice));
    } else if (method === 8) {
      const inflated = inflateRawSync(rawSlice, { maxOutputLength: MAX_ZIP_UNCOMPRESSED_BYTES });
      files.set(name, inflated);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) in XLSX.`);
    }
  }

  return files;
}

/**
 * Generates an Excel-compatible OOXML (.xlsx) workbook with string-only cells,
 * preserving leading zeros and neutralizing formulas cleanly.
 */
export function buildXlsxBuffer(
  sheetName: string,
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): Buffer {
  const safeSheetName = sheetName.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Students";
  const allRows = [
    headers.map((h) => String(h)),
    ...rows.map((r) => headers.map((_, idx) => sanitizeSpreadsheetCell(r[idx]))),
  ];

  const sheetRowsXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1;
      const cellsXml = cells
        .map((val, cIdx) => {
          const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  const worksheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRowsXml}</sheetData></worksheet>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`;

  return createStoredZip([
    { name: "[Content_Types].xml", data: Buffer.from(contentTypesXml, "utf8") },
    { name: "_rels/.rels", data: Buffer.from(rootRelsXml, "utf8") },
    { name: "xl/workbook.xml", data: Buffer.from(workbookXml, "utf8") },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(workbookRelsXml, "utf8") },
    { name: "xl/worksheets/sheet1.xml", data: Buffer.from(worksheetXml, "utf8") },
  ]);
}

/**
 * Parses an OOXML (.xlsx) buffer without executing macros or formulas,
 * preserving leading zeros on text cells and shared strings.
 */
export function parseXlsxBuffer(buffer: Buffer): ParsedTabularSheet {
  const files = readZipEntries(buffer);
  const sharedStringsXml = files.get("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const sharedStrings: string[] = [];
  if (sharedStringsXml) {
    const siMatches = sharedStringsXml.matchAll(/<si>([\s\S]*?)<\/si>/g);
    for (const m of siMatches) {
      const inner = m[1] ?? "";
      const tMatches = [...inner.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g)].map((x) => unescapeXml(x[1] ?? ""));
      sharedStrings.push(tMatches.join(""));
    }
  }

  const sheetXml =
    files.get("xl/worksheets/sheet1.xml")?.toString("utf8") ??
    [...files.entries()].find(([k]) => k.startsWith("xl/worksheets/") && k.endsWith(".xml"))?.[1].toString("utf8");

  if (!sheetXml) {
    throw new Error("No worksheet XML found inside XLSX workbook.");
  }

  const rowBlocks = [...sheetXml.matchAll(/<row(?:\s+[^>]*)?>([\s\S]*?)<\/row>/g)];
  const matrix: string[][] = [];
  let rejectedFormulasCount = 0;

  for (const rowMatch of rowBlocks.slice(0, MAX_IMPORT_ROWS + 1)) {
    const rowXml = rowMatch[1] ?? "";
    const cellBlocks = [...rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)];
    const parsedRow: string[] = [];

    for (const cMatch of cellBlocks) {
      const attrs = cMatch[1] ?? "";
      const body = cMatch[2] ?? "";
      const refMatch = attrs.match(/r="([A-Z]+)\d+"/);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]!) : parsedRow.length;
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : "";

      if (/<f(?:\s+[^>]*)?>[\s\S]*?<\/f>/.test(body)) {
        // Explicit formula tag in XML -> do not trust formula results blindly; clear & count
        rejectedFormulasCount += 1;
        parsedRow[colIdx] = "";
        continue;
      }

      let val = "";
      if (cellType === "s") {
        const vMatch = body.match(/<v>(\d+)<\/v>/);
        const sIdx = vMatch ? Number(vMatch[1]) : -1;
        val = sIdx >= 0 ? (sharedStrings[sIdx] ?? "") : "";
      } else if (cellType === "inlineStr") {
        const tMatches = [...body.matchAll(/<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g)].map((x) => unescapeXml(x[1] ?? ""));
        val = tMatches.join("");
      } else {
        const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
        val = vMatch ? unescapeXml(vMatch[1] ?? "") : "";
      }

      const checked = stripUnsafeFormulaOnRead(val);
      if (checked.wasFormula) {
        rejectedFormulasCount += 1;
        parsedRow[colIdx] = "";
      } else {
        parsedRow[colIdx] = checked.value.trim();
      }
    }

    if (parsedRow.some((v) => v && v.trim() !== "")) {
      matrix.push(parsedRow);
    }
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [], rawRows: [], rejectedFormulasCount };
  }

  const headers = matrix[0]!.map((h) => (h ?? "").trim());
  const dataRows = matrix.slice(1, MAX_IMPORT_ROWS + 1);
  const rows: Record<string, string>[] = [];
  const rawRows: string[][] = [];

  for (const r of dataRows) {
    const cleanRow: string[] = [];
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i += 1) {
      const val = r[i] ?? "";
      cleanRow.push(val);
      const header = headers[i];
      if (header) obj[header] = val;
    }
    rawRows.push(cleanRow);
    rows.push(obj);
  }

  return { headers, rows, rawRows, rejectedFormulasCount };
}

const FICTIONAL_SAMPLE_ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  [
    "ADM-2027-0101",
    "Aarav",
    "",
    "Verma",
    "2016-05-14",
    "MALE",
    "2026-12-01",
    "MAIN",
    "2026-2027",
    "Grade 5",
    "A",
    "005",
    "Rohan Verma",
    "Father",
    "+15550104001",
    "rohan.verma@example.test",
    "42 Oak Avenue",
    "Springfield",
    "IL",
    "06270",
    "ACTIVE",
  ],
  [
    "ADM-2027-0102",
    "Ananya",
    "K.",
    "Nair",
    "2015-09-22",
    "FEMALE",
    "2026-12-01",
    "MAIN",
    "2026-2027",
    "Grade 6",
    "B",
    "012",
    "Kavita Nair",
    "Mother",
    "+15550104002",
    "kavita.nair@example.test",
    "18 Maple Lane",
    "Springfield",
    "IL",
    "06271",
    "ACTIVE",
  ],
];

export function generateSampleImportCsv(): string {
  return serializeCsvTable(STANDARD_STUDENT_IMPORT_COLUMNS, FICTIONAL_SAMPLE_ROWS);
}

export function generateSampleImportXlsx(): Buffer {
  return buildXlsxBuffer("StudentImportTemplate", STANDARD_STUDENT_IMPORT_COLUMNS, FICTIONAL_SAMPLE_ROWS);
}
