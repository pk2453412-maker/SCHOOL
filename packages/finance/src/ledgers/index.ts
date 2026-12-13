import type { FinanceAccountType } from "../types/index";
import { accountNormalSide } from "../accounting/index";

export interface GeneralLedgerEntryRow {
  journalId: string;
  journalNumber: string;
  transactionDateIso: string;
  description: string;
  sourceModule: string;
  sourceTransactionId: string | null;
  branchId: string | null;
  costCenterId: string | null;
  debitMinor: bigint;
  creditMinor: bigint;
  runningBalanceMinor: bigint;
}

export function buildGeneralLedgerStatement(input: {
  accountType: FinanceAccountType;
  openingDebitMinor: bigint;
  openingCreditMinor: bigint;
  lines: readonly {
    journalId: string;
    journalNumber: string;
    transactionDate: Date;
    description: string;
    sourceModule: string;
    sourceTransactionId: string | null;
    branchId: string | null;
    costCenterId: string | null;
    debitMinor: bigint;
    creditMinor: bigint;
  }[];
}): {
  openingBalanceMinor: bigint;
  totalDebitMinor: bigint;
  totalCreditMinor: bigint;
  closingBalanceMinor: bigint;
  rows: GeneralLedgerEntryRow[];
} {
  const normal = accountNormalSide(input.accountType);
  const openingBalanceMinor =
    normal === "DEBIT"
      ? input.openingDebitMinor - input.openingCreditMinor
      : input.openingCreditMinor - input.openingDebitMinor;

  let running = openingBalanceMinor;
  let totalDebitMinor = 0n;
  let totalCreditMinor = 0n;
  const sorted = [...input.lines].sort((a, b) => {
    const dt = a.transactionDate.getTime() - b.transactionDate.getTime();
    return dt !== 0 ? dt : a.journalNumber.localeCompare(b.journalNumber);
  });

  const rows: GeneralLedgerEntryRow[] = sorted.map((line) => {
    totalDebitMinor += line.debitMinor;
    totalCreditMinor += line.creditMinor;
    running += normal === "DEBIT" ? line.debitMinor - line.creditMinor : line.creditMinor - line.debitMinor;
    return {
      journalId: line.journalId,
      journalNumber: line.journalNumber,
      transactionDateIso: line.transactionDate.toISOString().slice(0, 10),
      description: line.description,
      sourceModule: line.sourceModule,
      sourceTransactionId: line.sourceTransactionId,
      branchId: line.branchId,
      costCenterId: line.costCenterId,
      debitMinor: line.debitMinor,
      creditMinor: line.creditMinor,
      runningBalanceMinor: running,
    };
  });

  return {
    openingBalanceMinor,
    totalDebitMinor,
    totalCreditMinor,
    closingBalanceMinor: running,
    rows,
  };
}

export interface StudentLedgerEventInput {
  date: Date;
  reference: string;
  description: string;
  kind: "CHARGE" | "PAYMENT" | "CREDIT_APPLIED" | "CONCESSION_OR_ADJUSTMENT" | "REFUND" | "REVERSAL";
  chargeMinor?: bigint;
  paymentMinor?: bigint;
  creditMinor?: bigint;
  adjustmentMinor?: bigint;
}

export interface StudentLedgerRow {
  dateIso: string;
  reference: string;
  description: string;
  kind: StudentLedgerEventInput["kind"];
  chargeMinor: bigint;
  paymentMinor: bigint;
  creditMinor: bigint;
  adjustmentMinor: bigint;
  runningBalanceMinor: bigint;
}

export function buildStudentFinancialLedger(events: readonly StudentLedgerEventInput[]): {
  rows: StudentLedgerRow[];
  totalChargesMinor: bigint;
  totalPaymentsMinor: bigint;
  totalCreditsMinor: bigint;
  totalAdjustmentsMinor: bigint;
  closingBalanceMinor: bigint;
} {
  let running = 0n;
  let totalChargesMinor = 0n;
  let totalPaymentsMinor = 0n;
  let totalCreditsMinor = 0n;
  let totalAdjustmentsMinor = 0n;

  const sorted = [...events].sort((a, b) => a.date.getTime() - b.date.getTime());
  const rows: StudentLedgerRow[] = sorted.map((ev) => {
    const ch = ev.chargeMinor ?? 0n;
    const pay = ev.paymentMinor ?? 0n;
    const cr = ev.creditMinor ?? 0n;
    const adj = ev.adjustmentMinor ?? 0n;
    totalChargesMinor += ch;
    totalPaymentsMinor += pay;
    totalCreditsMinor += cr;
    totalAdjustmentsMinor += adj;
    running += ch - pay - cr + adj;
    return {
      dateIso: ev.date.toISOString().slice(0, 10),
      reference: ev.reference,
      description: ev.description,
      kind: ev.kind,
      chargeMinor: ch,
      paymentMinor: pay,
      creditMinor: cr,
      adjustmentMinor: adj,
      runningBalanceMinor: running,
    };
  });

  return {
    rows,
    totalChargesMinor,
    totalPaymentsMinor,
    totalCreditsMinor,
    totalAdjustmentsMinor,
    closingBalanceMinor: running,
  };
}

export function reconcileSubledgerWithControlAccount(input: {
  subledgerNetReceivableMinor: bigint;
  glReceivableControlBalanceMinor: bigint;
}): { reconciles: boolean; varianceMinor: bigint } {
  const varianceMinor = input.subledgerNetReceivableMinor - input.glReceivableControlBalanceMinor;
  return { reconciles: varianceMinor === 0n, varianceMinor };
}
