export type FinanceImportKind =
  | "FEE_STRUCTURES"
  | "LEGACY_OUTSTANDING_FEES"
  | "OPENING_BALANCES"
  | "HISTORICAL_PAYMENTS"
  | "VENDORS"
  | "BANK_STATEMENT";

export interface ImportRowValidationResult {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  normalized: Record<string, string>;
}

const REQUIRED_COLUMNS: Record<FinanceImportKind, readonly string[]> = {
  FEE_STRUCTURES: ["code", "name", "category_code", "amount"],
  LEGACY_OUTSTANDING_FEES: ["admission_number", "invoice_number", "due_date", "outstanding_amount"],
  OPENING_BALANCES: ["account_code", "debit_amount", "credit_amount"],
  HISTORICAL_PAYMENTS: ["admission_number", "payment_date", "amount", "method", "reference"],
  VENDORS: ["code", "name"],
  BANK_STATEMENT: ["transaction_date", "description", "debit_amount", "credit_amount"],
};

export function validateFinanceImportRows(
  kind: FinanceImportKind,
  rows: ReadonlyArray<Record<string, string>>,
): {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  results: ImportRowValidationResult[];
} {
  const required = REQUIRED_COLUMNS[kind];
  const seenKeys = new Set<string>();
  const results: ImportRowValidationResult[] = [];
  let validRows = 0;

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 1;
    const errors: string[] = [];
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[k.trim().toLowerCase()] = String(v ?? "").trim();
    }

    for (const col of required) {
      if (!normalized[col]) {
        errors.push(`Missing required column "${col}"`);
      }
    }

    if (kind === "OPENING_BALANCES") {
      const dr = Number(normalized.debit_amount || "0");
      const cr = Number(normalized.credit_amount || "0");
      if (Number.isNaN(dr) || Number.isNaN(cr) || dr < 0 || cr < 0) {
        errors.push("Opening debit/credit values must be non-negative numbers");
      }
      if (dr > 0 && cr > 0) {
        errors.push("An opening balance line cannot have both non-zero debit and credit");
      }
    }

    const dedupeKey =
      kind === "LEGACY_OUTSTANDING_FEES"
        ? normalized.invoice_number
        : kind === "VENDORS"
          ? normalized.code
          : kind === "OPENING_BALANCES"
            ? normalized.account_code
            : "";
    if (dedupeKey) {
      if (seenKeys.has(dedupeKey)) errors.push(`Duplicate identifier "${dedupeKey}" within import file`);
      seenKeys.add(dedupeKey);
    }

    const valid = errors.length === 0;
    if (valid) validRows += 1;
    results.push({ rowNumber, valid, errors, normalized });
  });

  return {
    totalRows: rows.length,
    validRows,
    invalidRows: rows.length - validRows,
    results,
  };
}
