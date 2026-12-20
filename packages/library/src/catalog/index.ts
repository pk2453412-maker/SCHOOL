const ISBN_10_PATTERN = /^\d{9}[\dX]$/;
const ISBN_13_PATTERN = /^\d{13}$/;

export function normalizeIsbn(value: string): string {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn10(value: string): boolean {
  const isbn = normalizeIsbn(value);
  if (!ISBN_10_PATTERN.test(isbn)) return false;
  const checksum = Array.from(isbn).reduce((sum, character, index) => {
    const digit = character === "X" ? 10 : Number(character);
    return sum + digit * (10 - index);
  }, 0);
  return checksum % 11 === 0;
}

export function isValidIsbn13(value: string): boolean {
  const isbn = normalizeIsbn(value);
  if (!ISBN_13_PATTERN.test(isbn)) return false;
  const checksum = Array.from(isbn.slice(0, 12)).reduce(
    (sum, character, index) => sum + Number(character) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return (10 - (checksum % 10)) % 10 === Number(isbn[12]);
}

export function isValidIsbn(value: string): boolean {
  return isValidIsbn10(value) || isValidIsbn13(value);
}

export function formatBookCopyLabel(input: {
  title: string;
  accessionNumber: string;
  barcode: string;
}): { title: string; accessionNumber: string; barcode: string } {
  return {
    title: input.title.trim(),
    accessionNumber: input.accessionNumber.trim(),
    barcode: input.barcode.trim(),
  };
}

/**
 * Formats a sequential accession number without renumbering existing inventory.
 * Supported tokens: {PREFIX}, {YEAR}, {SEQ:N} (defaults to 6 zero-padded digits).
 */
export function formatAccessionNumber(
  pattern: string,
  sequence: number,
  options?: { prefix?: string; year?: number },
): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError("Accession sequence must be a positive integer.");
  }
  const prefix = (options?.prefix ?? "LIB").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "LIB";
  const year = String(options?.year ?? new Date().getUTCFullYear());
  let out = pattern.trim() || "{PREFIX}-{SEQ:6}";
  out = out.replace(/\{PREFIX\}/gi, prefix).replace(/\{YEAR\}/gi, year);
  if (/\{SEQ(?::(\d+))?\}/i.test(out)) {
    out = out.replace(/\{SEQ(?::(\d+))?\}/gi, (_m, padStr?: string) => {
      const pad = Math.min(10, Math.max(1, Number(padStr ?? 6)));
      return String(sequence).padStart(pad, "0");
    });
  } else {
    out = `${out}-${String(sequence).padStart(6, "0")}`;
  }
  return out.slice(0, 64);
}

export interface BookCsvRow {
  rowNumber: number;
  title: string;
  subtitle?: string;
  authors: string[];
  publisherName?: string;
  editionLabel?: string;
  publicationYear?: number | null;
  isbn?: string | null;
  categoryCode?: string;
  language?: string;
  recommendedGrade?: string;
  quantity: number;
  accessionNumber?: string;
  barcode?: string;
  rack?: string;
  shelf?: string;
  purchasedAt?: string | null;
  acquisitionCost?: string | null;
  condition: "NEW" | "GOOD" | "FAIR" | "DAMAGED";
}

export interface BookCsvParseResult {
  rows: BookCsvRow[];
  errors: Array<{ rowNumber: number; field: string; message: string }>;
}

export const BOOK_IMPORT_CSV_TEMPLATE =
  "title,authors,isbn,publisher,edition,publication_year,category_code,language,recommended_grade,quantity,accession_number,barcode,rack,shelf,purchased_at,condition\n" +
  '"Introduction to Physics","H. C. Verma","9788177091878","Bharati Bhawan","Volume 1",2022,"SCI","English","Class 11",2,"LIB-000101","LIB000101","Rack A","Shelf 01","2026-04-10","NEW"\n';

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseBookImportCsv(csvText: string): BookCsvParseResult {
  const clean = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = clean.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, field: "file", message: "CSV must include a header row and at least one book row." }],
    };
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, "_"));
  const col = (name: string) => headers.indexOf(name);
  if (col("title") === -1) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, field: "title", message: "Missing required column: title." }],
    };
  }

  const rows: BookCsvRow[] = [];
  const errors: BookCsvParseResult["errors"] = [];
  const validConditions = new Set(["NEW", "GOOD", "FAIR", "DAMAGED"]);

  for (let i = 1; i < lines.length && i <= 500; i += 1) {
    const rowNumber = i + 1;
    const cells = parseCsvLine(lines[i]!);
    const get = (name: string) => {
      const idx = col(name);
      return idx === -1 ? "" : (cells[idx] ?? "").trim();
    };

    const title = get("title");
    if (!title) {
      errors.push({ rowNumber, field: "title", message: "Title is required." });
      continue;
    }

    const rawIsbn = get("isbn");
    let isbn: string | null = null;
    if (rawIsbn) {
      const normalized = normalizeIsbn(rawIsbn);
      if (!isValidIsbn(normalized)) {
        errors.push({ rowNumber, field: "isbn", message: `Invalid ISBN checksum: ${rawIsbn}` });
        continue;
      }
      isbn = normalized;
    }

    const rawYear = get("publication_year");
    let publicationYear: number | null = null;
    if (rawYear) {
      const parsedYear = Number(rawYear);
      if (!Number.isInteger(parsedYear) || parsedYear < 1000 || parsedYear > 9999) {
        errors.push({ rowNumber, field: "publication_year", message: `Invalid year: ${rawYear}` });
        continue;
      }
      publicationYear = parsedYear;
    }

    const rawQty = get("quantity");
    const quantity = rawQty ? Number(rawQty) : 1;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      errors.push({ rowNumber, field: "quantity", message: "Quantity must be an integer between 1 and 50." });
      continue;
    }

    const rawCondition = (get("condition") || "GOOD").toUpperCase();
    const condition = (validConditions.has(rawCondition) ? rawCondition : "GOOD") as BookCsvRow["condition"];

    const purchasedAt = get("purchased_at") || null;
    if (purchasedAt && !/^\d{4}-\d{2}-\d{2}$/.test(purchasedAt)) {
      errors.push({ rowNumber, field: "purchased_at", message: "Date must use YYYY-MM-DD format." });
      continue;
    }

    rows.push({
      rowNumber,
      title,
      subtitle: get("subtitle") || undefined,
      authors: get("authors").split(/[;|]/).map((a) => a.trim()).filter(Boolean),
      publisherName: get("publisher") || undefined,
      editionLabel: get("edition") || undefined,
      publicationYear,
      isbn,
      categoryCode: get("category_code") || undefined,
      language: get("language") || undefined,
      recommendedGrade: get("recommended_grade") || undefined,
      quantity,
      accessionNumber: get("accession_number") || undefined,
      barcode: get("barcode") || undefined,
      rack: get("rack") || undefined,
      shelf: get("shelf") || undefined,
      purchasedAt,
      acquisitionCost: get("acquisition_cost") || null,
      condition,
    });
  }

  return { rows, errors };
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
