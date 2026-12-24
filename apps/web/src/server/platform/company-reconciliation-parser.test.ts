import { describe, expect, it } from "vitest";
import { parseCompanyStatementCsv, StatementCsvInputError } from "./company-reconciliation-parser";

describe("parseCompanyStatementCsv", () => {
  it("parses quoted commas, escaped quotes, CRLF and optional references", () => {
    const csv = '\uFEFFtransactionDate,description,debitMinor,creditMinor,externalReference\r\n2027-05-01,"UPI, transfer to \"\"School A\"\"",2500,,BANK-1\r\n2027-05-02,Customer payment,,5000,BANK-2\r\n';
    expect(parseCompanyStatementCsv(csv, "2027-05-01", "2027-05-31")).toEqual([
      { transactionDate: "2027-05-01", description: 'UPI, transfer to "School A"', debitMinor: "2500", creditMinor: "0", externalReference: "BANK-1" },
      { transactionDate: "2027-05-02", description: "Customer payment", debitMinor: "0", creditMinor: "5000", externalReference: "BANK-2" },
    ]);
  });

  it("rejects rows with both debit and credit or with neither amount", () => {
    const header = "transactionDate,description,debitMinor,creditMinor";
    expect(() => parseCompanyStatementCsv(`${header}\n2027-05-01,Invalid,100,100`, "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
    expect(() => parseCompanyStatementCsv(`${header}\n2027-05-01,Invalid,,`, "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
  });

  it("rejects invalid and out-of-range dates", () => {
    const header = "transactionDate,description,debitMinor,creditMinor";
    expect(() => parseCompanyStatementCsv(`${header}\n2027-05-32,Invalid,100,`, "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
    expect(() => parseCompanyStatementCsv(`${header}\n2027-06-01,Invalid,100,`, "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
  });

  it("rejects missing headers and unclosed quotes", () => {
    expect(() => parseCompanyStatementCsv("date,amount\n2027-05-01,100", "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
    expect(() => parseCompanyStatementCsv("transactionDate,description,debitMinor,creditMinor\n2027-05-01,\"bad,100,", "2027-05-01", "2027-05-31"))
      .toThrowError(StatementCsvInputError);
  });

  it("rejects amounts beyond the supported signed integer range", () => {
    const csv = "transactionDate,description,debitMinor,creditMinor\n2027-05-01,Too large,9223372036854775808,";
    expect(() => parseCompanyStatementCsv(csv, "2027-05-01", "2027-05-31")).toThrowError(StatementCsvInputError);
  });
});
