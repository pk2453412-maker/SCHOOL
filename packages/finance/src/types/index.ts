export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "AED" | "SGD";

export type AccountingBasis = "ACCRUAL" | "CASH";
export type FinancialPeriodStatus = "OPEN" | "UNDER_REVIEW" | "CLOSED" | "REOPENED";
export type FinanceAccountType = "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE";
export type JournalStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "POSTED" | "REVERSED" | "CANCELLED";
export type FeeStructureStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "ACTIVE" | "ARCHIVED";
export type FeeFrequency = "ONE_TIME" | "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "ANNUAL" | "CUSTOM";
export type StudentFeeInvoiceStatus = "DRAFT" | "ISSUED" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "CANCELLED";
export type FeePaymentStatus = "PENDING_VERIFICATION" | "VERIFIED" | "FAILED" | "REVERSED";
export type FeePaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
export type ChequeLifecycleStatus = "NONE" | "RECEIVED" | "DEPOSITED" | "CLEARED" | "RETURNED" | "CANCELLED";
export type VoucherType = "RECEIPT" | "PAYMENT" | "JOURNAL" | "CONTRA";
export type FeeRefundStatus = "REQUESTED" | "APPROVED" | "PENDING" | "FAILED" | "PARTIALLY_COMPLETED" | "COMPLETED" | "REJECTED";
export type FinanceApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";

export type AgingBucketKey = "CURRENT" | "DAYS_1_30" | "DAYS_31_60" | "DAYS_61_90" | "ABOVE_90";

export interface Money {
  amountMinor: bigint;
  currency: CurrencyCode;
}

export interface SerializedMoney {
  amountMinor: string;
  currency: CurrencyCode;
  formatted: string;
}

export interface JournalLineInput {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType?: FinanceAccountType;
  branchId?: string | null;
  costCenterId?: string | null;
  description?: string | null;
  debitMinor: bigint;
  creditMinor: bigint;
}

export interface TrialBalanceRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  type: FinanceAccountType;
  openingDebitMinor: bigint;
  openingCreditMinor: bigint;
  periodDebitMinor: bigint;
  periodCreditMinor: bigint;
  closingDebitMinor: bigint;
  closingCreditMinor: bigint;
}

export interface ReceiptBreakdownLine {
  categoryCode: string;
  categoryName: string;
  amountMinor: bigint;
}

export interface FeeReceiptSnapshotData {
  schoolName: string;
  schoolAddress: string;
  schoolLogoUrl?: string | null;
  branchName: string;
  receiptNumber: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  sectionName: string | null;
  academicSessionName: string;
  paymentDateIso: string;
  currency: CurrencyCode;
  paymentAmountMinor: bigint;
  allocatedAmountMinor: bigint;
  unappliedCreditMinor: bigint;
  remainingBalanceMinor: bigint;
  paymentMethod: FeePaymentMethod;
  paymentReference: string;
  collectorName: string;
  breakdown: ReceiptBreakdownLine[];
  cancelled?: boolean;
  cancellationReason?: string | null;
  reprintCount?: number;
}
