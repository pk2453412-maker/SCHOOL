import { serializeFinanceCsv } from "@arclivo/finance/policies";

export function assertLiveBankTransferExecutionAllowed(executeLiveBankTransfer: boolean): void {
  if (executeLiveBankTransfer && process.env.PAYROLL_BANK_EXECUTION_ENABLED !== "true") {
    throw new Error(
      "Live automated bank payroll transfer execution is disabled by safety policy (PAYROLL_BANK_EXECUTION_ENABLED=true required after banking integration review)",
    );
  }
}

export interface BankPaymentInstructionRow {
  employeeCode: string;
  employeeName: string;
  bankName: string;
  accountLast4: string;
  routingLast4: string;
  amountMajor: string;
  currency: string;
  paymentReference: string;
}

/**
 * Generates an exportable bank payment file for manual treasury upload.
 * Generating this file NEVER proves actual settlement; recorded bank confirmation is required separately.
 */
export function buildBankPaymentExportFile(rows: readonly BankPaymentInstructionRow[]): {
  csvContent: string;
  notice: string;
  recordCount: number;
} {
  const csvContent = serializeFinanceCsv(
    [
      "EMPLOYEE_CODE",
      "BENEFICIARY_NAME",
      "BANK_NAME",
      "MASKED_ACCOUNT",
      "ROUTING_HINT",
      "CURRENCY",
      "AMOUNT",
      "PAYMENT_REF",
      "SETTLEMENT_NOTE",
    ],
    rows.map((r) => [
      r.employeeCode,
      r.employeeName,
      r.bankName,
      `XXXX${r.accountLast4}`,
      `XXXX${r.routingLast4}`,
      r.currency,
      r.amountMajor,
      r.paymentReference,
      "EXPORT_ONLY_NOT_PROOF_OF_PAYMENT",
    ]),
  );

  return {
    csvContent,
    notice: "Generated bank payment batch file only. Do not mark salaries PAID until bank execution is confirmed.",
    recordCount: rows.length,
  };
}
