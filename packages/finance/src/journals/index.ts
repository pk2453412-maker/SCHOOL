import type { JournalLineInput } from "../types/index";
import { validateJournalLines } from "../accounting/index";

export interface JournalAccountRef {
  accountId: string;
  accountCode: string;
  accountName: string;
}

function assertValidGeneratedJournal(lines: JournalLineInput[], context: string): JournalLineInput[] {
  const check = validateJournalLines(lines);
  if (!check.valid) {
    throw new Error(`Invalid auto-generated journal (${context}): ${check.error}`);
  }
  return lines;
}

export function buildFeeInvoiceJournalLines(input: {
  receivableAccount: JournalAccountRef;
  creditBreakdowns: readonly {
    account: JournalAccountRef;
    amountMinor: bigint;
    description: string;
  }[];
  discountAccount?: JournalAccountRef | null;
  discountMinor?: bigint;
  branchId?: string | null;
}): JournalLineInput[] {
  const grossCreditMinor = input.creditBreakdowns.reduce((acc, row) => acc + row.amountMinor, 0n);
  const discountMinor = input.discountMinor ?? 0n;
  const netReceivableMinor = grossCreditMinor - discountMinor;
  if (netReceivableMinor <= 0n) {
    throw new Error("Fee invoice recognition journal requires positive net receivable amount");
  }

  const lines: JournalLineInput[] = [
    {
      ...input.receivableAccount,
      branchId: input.branchId ?? null,
      description: "Student fee receivable recognized on invoice",
      debitMinor: netReceivableMinor,
      creditMinor: 0n,
    },
  ];
  if (discountMinor > 0n && input.discountAccount) {
    lines.push({
      ...input.discountAccount,
      branchId: input.branchId ?? null,
      description: "Approved fee concession / scholarship offset",
      debitMinor: discountMinor,
      creditMinor: 0n,
    });
  }
  for (const row of input.creditBreakdowns) {
    if (row.amountMinor <= 0n) continue;
    lines.push({
      ...row.account,
      branchId: input.branchId ?? null,
      description: row.description,
      debitMinor: 0n,
      creditMinor: row.amountMinor,
    });
  }
  return assertValidGeneratedJournal(lines, "fee-invoice");
}

export function buildFeeCollectionJournalLines(input: {
  cashOrBankAccount: JournalAccountRef;
  receivableAccount: JournalAccountRef;
  advanceLiabilityAccount: JournalAccountRef;
  allocatedToInvoicesMinor: bigint;
  advanceCreditMinor: bigint;
  branchId?: string | null;
  referenceLabel: string;
}): JournalLineInput[] {
  const totalReceivedMinor = input.allocatedToInvoicesMinor + input.advanceCreditMinor;
  if (totalReceivedMinor <= 0n) {
    throw new RangeError("Fee collection journal requires positive received amount");
  }
  const lines: JournalLineInput[] = [
    {
      ...input.cashOrBankAccount,
      branchId: input.branchId ?? null,
      description: `Fee collection (${input.referenceLabel})`,
      debitMinor: totalReceivedMinor,
      creditMinor: 0n,
    },
  ];
  if (input.allocatedToInvoicesMinor > 0n) {
    lines.push({
      ...input.receivableAccount,
      branchId: input.branchId ?? null,
      description: `Settlement of student fee receivables (${input.referenceLabel})`,
      debitMinor: 0n,
      creditMinor: input.allocatedToInvoicesMinor,
    });
  }
  if (input.advanceCreditMinor > 0n) {
    lines.push({
      ...input.advanceLiabilityAccount,
      branchId: input.branchId ?? null,
      description: `Unapplied advance fee credit liability (${input.referenceLabel})`,
      debitMinor: 0n,
      creditMinor: input.advanceCreditMinor,
    });
  }
  return assertValidGeneratedJournal(lines, "fee-collection");
}

export function buildAdvanceCreditAllocationJournalLines(input: {
  advanceLiabilityAccount: JournalAccountRef;
  receivableAccount: JournalAccountRef;
  amountMinor: bigint;
  branchId?: string | null;
  referenceLabel: string;
}): JournalLineInput[] {
  return assertValidGeneratedJournal(
    [
      {
        ...input.advanceLiabilityAccount,
        branchId: input.branchId ?? null,
        description: `Advance credit applied (${input.referenceLabel})`,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.receivableAccount,
        branchId: input.branchId ?? null,
        description: `Student receivable settled by advance credit (${input.referenceLabel})`,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "advance-credit-allocation",
  );
}

export function buildFeeRefundJournalLines(input: {
  debitSourceAccount: JournalAccountRef; // Student Advance Liability, Security Deposit Liability, or Fee Refund Contra
  cashOrBankAccount: JournalAccountRef;
  amountMinor: bigint;
  branchId?: string | null;
  refundNumber: string;
}): JournalLineInput[] {
  return assertValidGeneratedJournal(
    [
      {
        ...input.debitSourceAccount,
        branchId: input.branchId ?? null,
        description: `Fee refund disbursement (${input.refundNumber})`,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.cashOrBankAccount,
        branchId: input.branchId ?? null,
        description: `Cash/bank outflow for refund (${input.refundNumber})`,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "fee-refund",
  );
}

export function buildNonFeeIncomeJournalLines(input: {
  cashOrBankAccount: JournalAccountRef;
  incomeAccount: JournalAccountRef;
  amountMinor: bigint;
  branchId?: string | null;
  costCenterId?: string | null;
  description: string;
}): JournalLineInput[] {
  return assertValidGeneratedJournal(
    [
      {
        ...input.cashOrBankAccount,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        description: input.description,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.incomeAccount,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        description: input.description,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "non-fee-income",
  );
}

export function buildExpenseOrVendorBillPostingLines(input: {
  expenseAccount: JournalAccountRef;
  creditAccount: JournalAccountRef; // Cash/Bank (direct pay) or Vendor Payable (accrual bill)
  amountMinor: bigint;
  branchId?: string | null;
  costCenterId?: string | null;
  description: string;
}): JournalLineInput[] {
  return assertValidGeneratedJournal(
    [
      {
        ...input.expenseAccount,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        description: input.description,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.creditAccount,
        branchId: input.branchId ?? null,
        costCenterId: input.costCenterId ?? null,
        description: input.description,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "expense-or-bill",
  );
}

export function buildInterBankTransferJournalLines(input: {
  destinationBankAccount: JournalAccountRef;
  sourceBankAccount: JournalAccountRef;
  amountMinor: bigint;
  branchId?: string | null;
  transferNumber: string;
}): JournalLineInput[] {
  if (input.destinationBankAccount.accountId === input.sourceBankAccount.accountId) {
    throw new Error("Source and destination bank ledger accounts must differ for contra transfers");
  }
  return assertValidGeneratedJournal(
    [
      {
        ...input.destinationBankAccount,
        branchId: input.branchId ?? null,
        description: `Inter-account contra inflow (${input.transferNumber})`,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.sourceBankAccount,
        branchId: input.branchId ?? null,
        description: `Inter-account contra outflow (${input.transferNumber})`,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "contra-transfer",
  );
}

export function buildPayrollRecognitionJournalLines(input: {
  salaryExpenseAccount: JournalAccountRef;
  employerContributionExpenseAccount?: JournalAccountRef | null;
  salaryPayableAccount: JournalAccountRef;
  statutoryPayableAccount: JournalAccountRef;
  advanceRecoveryAssetAccount?: JournalAccountRef | null;
  grossSalaryMinor: bigint;
  netPayableMinor: bigint;
  statutoryDeductionsMinor: bigint;
  advanceRecoveryMinor: bigint;
  otherDeductionsMinor: bigint;
  employerContributionsMinor: bigint;
  runNumber: string;
  branchId?: string | null;
}): JournalLineInput[] {
  const lines: JournalLineInput[] = [
    {
      ...input.salaryExpenseAccount,
      branchId: input.branchId ?? null,
      description: `Payroll gross salary expense (${input.runNumber})`,
      debitMinor: input.grossSalaryMinor,
      creditMinor: 0n,
    },
    {
      ...input.salaryPayableAccount,
      branchId: input.branchId ?? null,
      description: `Net salary payable (${input.runNumber})`,
      debitMinor: 0n,
      creditMinor: input.netPayableMinor,
    },
  ];
  const combinedStatutoryAndOther = input.statutoryDeductionsMinor + input.otherDeductionsMinor;
  if (combinedStatutoryAndOther > 0n) {
    lines.push({
      ...input.statutoryPayableAccount,
      branchId: input.branchId ?? null,
      description: `Statutory & payroll deductions payable (${input.runNumber})`,
      debitMinor: 0n,
      creditMinor: combinedStatutoryAndOther,
    });
  }
  if (input.advanceRecoveryMinor > 0n) {
    const recoveryAcc = input.advanceRecoveryAssetAccount ?? input.statutoryPayableAccount;
    lines.push({
      ...recoveryAcc,
      branchId: input.branchId ?? null,
      description: `Employee salary advance/loan recovery (${input.runNumber})`,
      debitMinor: 0n,
      creditMinor: input.advanceRecoveryMinor,
    });
  }
  if (input.employerContributionsMinor > 0n && input.employerContributionExpenseAccount) {
    lines.push(
      {
        ...input.employerContributionExpenseAccount,
        branchId: input.branchId ?? null,
        description: `Employer statutory contributions (${input.runNumber})`,
        debitMinor: input.employerContributionsMinor,
        creditMinor: 0n,
      },
      {
        ...input.statutoryPayableAccount,
        branchId: input.branchId ?? null,
        description: `Employer statutory payable (${input.runNumber})`,
        debitMinor: 0n,
        creditMinor: input.employerContributionsMinor,
      },
    );
  }
  return assertValidGeneratedJournal(lines, "payroll-recognition");
}

export function buildPayrollDisbursementJournalLines(input: {
  salaryPayableAccount: JournalAccountRef;
  bankOrCashAccount: JournalAccountRef;
  amountMinor: bigint;
  disbursementNumber: string;
  branchId?: string | null;
}): JournalLineInput[] {
  return assertValidGeneratedJournal(
    [
      {
        ...input.salaryPayableAccount,
        branchId: input.branchId ?? null,
        description: `Salary payable settled (${input.disbursementNumber})`,
        debitMinor: input.amountMinor,
        creditMinor: 0n,
      },
      {
        ...input.bankOrCashAccount,
        branchId: input.branchId ?? null,
        description: `Salary payment outflow (${input.disbursementNumber})`,
        debitMinor: 0n,
        creditMinor: input.amountMinor,
      },
    ],
    "payroll-disbursement",
  );
}
