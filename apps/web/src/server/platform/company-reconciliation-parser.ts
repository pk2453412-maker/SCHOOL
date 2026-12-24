import { z } from "zod";

export type ParsedCompanyStatementLine = {
  transactionDate: string;
  description: string;
  externalReference?: string;
  debitMinor: string;
  creditMinor: string;
};

export class StatementCsvInputError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "StatementCsvInputError";
  }
}

const statementDateSchema = z.iso.date();
const minorPattern = /^(0|[1-9][0-9]{0,18})$/;
const maxMinor = 9_223_372_036_854_775_807n;

export function parseCompanyStatementCsv(csv: string, startDate: string, endDate: string): ParsedCompanyStatementLine[] {
  if (Buffer.byteLength(csv, "utf8") > 1_500_000) throw new StatementCsvInputError("The statement CSV exceeds the 1.5 MB limit.", "STATEMENT_TOO_LARGE");
  const records: string[][] = [];
  let record: string[] = []; let field = ""; let quoted = false;
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index]!;
    if (quoted) {
      if (char === '"' && csv[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ",") { record.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && csv[index + 1] === "\n") index += 1;
      record.push(field); field = "";
      if (record.some((cell) => cell.trim())) records.push(record);
      record = [];
      if (records.length > 5_001) throw new StatementCsvInputError("A statement can contain at most 5,000 transaction rows.", "STATEMENT_ROW_LIMIT");
    } else field += char;
  }
  if (quoted) throw new StatementCsvInputError("The statement CSV contains an unclosed quoted value.", "INVALID_STATEMENT_CSV");
  record.push(field);
  if (record.some((cell) => cell.trim())) records.push(record);
  if (records.length < 2 || records.length > 5_001) throw new StatementCsvInputError("Add between 1 and 5,000 statement rows.", "INVALID_STATEMENT_CSV");

  const headers = records[0]!.map((cell) => cell.replace(/^\uFEFF/, "").trim().toLowerCase());
  const column = (name: string) => headers.indexOf(name);
  const dateIndex = column("transactiondate"); const descriptionIndex = column("description");
  const debitIndex = column("debitminor"); const creditIndex = column("creditminor"); const referenceIndex = column("externalreference");
  if ([dateIndex, descriptionIndex, debitIndex, creditIndex].some((index) => index < 0)) {
    throw new StatementCsvInputError("CSV headers must include transactionDate, description, debitMinor and creditMinor. externalReference is optional.", "INVALID_STATEMENT_HEADERS");
  }
  return records.slice(1).map((cells) => {
    const transactionDate = (cells[dateIndex] ?? "").trim();
    const description = (cells[descriptionIndex] ?? "").trim();
    const debitMinor = (cells[debitIndex] ?? "").trim() || "0";
    const creditMinor = (cells[creditIndex] ?? "").trim() || "0";
    const externalReference = referenceIndex < 0 ? undefined : (cells[referenceIndex] ?? "").trim() || undefined;
    const debitValid = minorPattern.test(debitMinor) && BigInt(debitMinor) <= maxMinor;
    const creditValid = minorPattern.test(creditMinor) && BigInt(creditMinor) <= maxMinor;
    if (!statementDateSchema.safeParse(transactionDate).success || transactionDate < startDate || transactionDate > endDate ||
        description.length < 1 || description.length > 500 || !debitValid || !creditValid ||
        (debitMinor === "0") === (creditMinor === "0") || (externalReference?.length ?? 0) > 180) {
      throw new StatementCsvInputError("Each statement row needs a valid in-range date, description and exactly one positive debit or credit amount in minor units.", "INVALID_STATEMENT_ROW");
    }
    return { transactionDate, description, ...(externalReference ? { externalReference } : {}), debitMinor, creditMinor };
  });
}
