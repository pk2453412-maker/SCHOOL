import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export interface AccountantDashboardPayload {
  currency: string;
  feesCollectedTodayMinor: string;
  feesCollectedThisMonthMinor: string;
  totalOutstandingMinor: string;
  totalOverdueMinor: string;
  collectionPercentage: number;
}

export interface OutstandingFeeItem {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  outstandingMinor: string;
  daysOverdue: number;
  status: string;
  dueDate?: string | null;
  className?: string | null;
}

export interface AccountantOutstandingPayload {
  currency: string;
  totalOutstandingMinor: string;
  items: OutstandingFeeItem[];
}

export interface ExpenseCategoryItem {
  id: string;
  code?: string;
  name: string;
}

export interface ExpenseRecordItem {
  id: string;
  expenseNumber: string;
  description: string;
  amountMinor: string;
  transactionDate: string;
  status: string;
  paymentMethod?: string | null;
  billReference?: string | null;
  category?: { name: string } | null;
}

export interface IncomeRecordItem {
  id: string;
  incomeNumber?: string;
  category: string;
  payerName?: string | null;
  description: string;
  amountMinor: string;
  transactionDate: string;
  paymentMethod?: string | null;
  status?: string;
}

export interface ExpensesAndIncomePayload {
  currency: string;
  expenses: ExpenseRecordItem[];
  income?: IncomeRecordItem[];
  categories?: ExpenseCategoryItem[];
  expenseCategories?: ExpenseCategoryItem[];
}

export interface ChartOfAccountItem {
  id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE" | string;
  isSystem?: boolean;
  isActive?: boolean;
  currentBalanceMinor?: string;
}

export interface JournalEntryItem {
  id: string;
  journalNumber?: string;
  transactionDate: string;
  description: string;
  status: string;
  sourceType?: string | null;
  totalDebitMinor?: string;
  totalCreditMinor?: string;
}

export interface FinancialYearItem {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  isCurrent?: boolean;
  periods?: Array<{ id: string; name?: string; startDate: string; endDate: string; status: string }>;
}

export interface BudgetRowItem {
  id: string;
  name?: string;
  accountName?: string;
  category?: string;
  allocatedMinor?: string;
  spentMinor?: string;
  varianceMinor?: string;
  utilizationPercent?: number;
}

export interface BankAccountItem {
  id: string;
  label?: string;
  bankName?: string;
  accountNumberMasked?: string;
  accountNumber?: string;
  balanceMinor?: string;
  closingBalanceMinor?: string;
  unreconciledCount?: number;
}

export interface CashSessionSummaryItem {
  id: string;
  registerName: string;
  status: string;
  openedAt?: string;
  closedAt?: string | null;
  openingBalanceMinor: string;
  expectedClosingMinor: string;
  varianceMinor?: string | null;
  requiresVarianceReview?: boolean;
}

export interface BankbookSummaryItem {
  bankAccountId?: string;
  id?: string;
  label?: string;
  bankName?: string;
  maskedAccount?: string;
  accountNumberMasked?: string;
  accountNumber?: string;
  closingBalanceMinor?: string;
  balanceMinor?: string;
  unreconciledCount?: number;
}

export interface CashbookAndBankbookPayload {
  currency?: string;
  cashBalanceMinor?: string;
  closingCashMinor?: string;
  bankBalanceMinor?: string;
  closingBankMinor?: string;
  cashSessions?: CashSessionSummaryItem[];
  bankbooks?: BankbookSummaryItem[];
  bankAccounts?: BankbookSummaryItem[];
  transfers?: Array<{
    id: string;
    transferDate?: string;
    description?: string;
    amountMinor?: string;
    status?: string;
  }>;
  unmatchedTransactions?: Array<{
    id: string;
    date?: string;
    description?: string;
    amountMinor?: string;
    status?: string;
  }>;
}

export interface ProcurementListPayload {
  requisitions?: Array<{
    id: string;
    requisitionNumber?: string;
    title?: string;
    department?: string | null;
    status: string;
    estimatedTotalMinor?: string;
    createdAt?: string;
  }>;
  purchaseOrders?: Array<{
    id: string;
    poNumber?: string;
    vendorName?: string | null;
    status: string;
    totalMinor?: string;
    createdAt?: string;
  }>;
}

export interface FeeStructurePayload {
  currency: string;
  categories?: Array<{ id: string; code: string; name: string; frequency: string }>;
  structures?: Array<{
    id: string;
    name: string;
    code?: string;
    academicClass?: { name: string } | null;
    branch?: { name: string } | null;
    items?: Array<{ id: string; amountMinor: string; feeCategory?: { name: string } | null }>;
  }>;
}

export const ACCOUNTANT_QUERY_KEYS = [
  "accountant-dash",
  "accountant-outstanding",
  "accountant-expenses",
  "accountant-accounts",
  "accountant-journals",
  "accountant-reports",
  "accountant-trial-balance",
  "accountant-reconciliation",
  "accountant-financial-years",
  "accountant-budgets",
  "accountant-procurement",
  "accountant-fee-structures",
  "leadership-finance-dash",
  "leadership-finance-outstanding",
  "leadership-expenses",
] as const;

export function invalidateAccountant(qc: QueryClient) {
  for (const key of ACCOUNTANT_QUERY_KEYS) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

/**
 * Parses a decimal money string (e.g. "1250.50") strictly into integer minor units
 * using string arithmetic (zero IEEE-754 floating-point drift).
 */
export function parseDecimalToMinorBigInt(input: string): bigint | null {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const paddedFrac = frac.padEnd(2, "0").slice(0, 2);
  return BigInt(whole) * 100n + BigInt(paddedFrac);
}

/**
 * Formats integer minor units (paise/cents) into an exact decimal string ("1250.50")
 * suitable for backend decimal payloads without floating-point rounding drift.
 */
export function minorToDecimalString(minor: bigint): string {
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const whole = abs / 100n;
  const frac = String(abs % 100n).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

/**
 * Caps a single-invoice fee allocation to min(payment, invoiceOutstanding)
 * so excess amounts remain available for other invoices or advance credit.
 */
export function computeSingleInvoiceAllocationMinor(
  paymentMinor: bigint,
  invoiceOutstandingMinor: bigint,
): bigint {
  if (paymentMinor <= 0n || invoiceOutstandingMinor <= 0n) return 0n;
  return paymentMinor < invoiceOutstandingMinor ? paymentMinor : invoiceOutstandingMinor;
}

/**
 * Allocates a payment FIFO across multiple unpaid invoices using exact BigInt minor units.
 */
export function computeMultiInvoiceAllocationsMinor(
  paymentMinor: bigint,
  targets: ReadonlyArray<{ invoiceId: string; outstandingMinor: bigint }>,
): { allocations: Array<{ invoiceId: string; allocatedMinor: bigint }>; unappliedCreditMinor: bigint } {
  let remaining = paymentMinor > 0n ? paymentMinor : 0n;
  const allocations: Array<{ invoiceId: string; allocatedMinor: bigint }> = [];
  for (const target of targets) {
    if (remaining <= 0n) break;
    const alloc = computeSingleInvoiceAllocationMinor(remaining, target.outstandingMinor);
    if (alloc > 0n) {
      allocations.push({ invoiceId: target.invoiceId, allocatedMinor: alloc });
      remaining -= alloc;
    }
  }
  return { allocations, unappliedCreditMinor: remaining };
}

/**
 * Validates that a manual journal entry is balanced using exact BigInt arithmetic.
 */
export function validateBalancedJournal(
  lines: ReadonlyArray<{ debitDecimal?: string; creditDecimal?: string }>,
): { valid: boolean; totalDebitMinor: bigint; totalCreditMinor: bigint; error?: string } {
  let totalDebit = 0n;
  let totalCredit = 0n;
  for (const line of lines) {
    const drRaw = line.debitDecimal?.trim() ?? "";
    const crRaw = line.creditDecimal?.trim() ?? "";
    const dr = drRaw ? parseDecimalToMinorBigInt(drRaw) : 0n;
    const cr = crRaw ? parseDecimalToMinorBigInt(crRaw) : 0n;
    if (dr === null || cr === null) {
      return { valid: false, totalDebitMinor: totalDebit, totalCreditMinor: totalCredit, error: "Invalid monetary amount." };
    }
    if (dr > 0n && cr > 0n) {
      return { valid: false, totalDebitMinor: totalDebit, totalCreditMinor: totalCredit, error: "A single line cannot have both debit and credit." };
    }
    totalDebit += dr;
    totalCredit += cr;
  }
  if (totalDebit === 0n) {
    return { valid: false, totalDebitMinor: totalDebit, totalCreditMinor: totalCredit, error: "Journal total must be greater than zero." };
  }
  if (totalDebit !== totalCredit) {
    return { valid: false, totalDebitMinor: totalDebit, totalCreditMinor: totalCredit, error: "Total debit must equal total credit." };
  }
  return { valid: true, totalDebitMinor: totalDebit, totalCreditMinor: totalCredit };
}

/**
 * Pure string-based integer grouping (safe on Android Hermes where Intl.NumberFormat.format
 * throws "TypeError: Cannot convert BigInt to number").
 */
function formatWholeDigits(digits: string, indianGrouping: boolean): string {
  if (digits.length <= 3) return digits;
  if (!indianGrouping) {
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${groupedRest},${lastThree}`;
}

/**
 * Formats integer minor units (paise/cents) accurately without silently truncating digits
 * or passing BigInt into Intl.NumberFormat (Hermes-safe).
 */
export function formatMinorMoney(
  minor: string | number | bigint | null | undefined,
  currency = "INR",
  language: "en" | "hi" = "en",
): string {
  if (minor === null || minor === undefined || minor === "") return "—";
  let bi: bigint;
  try {
    if (typeof minor === "bigint") bi = minor;
    else if (typeof minor === "string" && /^-?\d+$/.test(minor.trim())) bi = BigInt(minor.trim());
    else {
      const numeric = Number(minor);
      if (!Number.isFinite(numeric)) return "—";
      bi = BigInt(Math.round(numeric));
    }
  } catch {
    return "—";
  }
  const negative = bi < 0n;
  const abs = negative ? -bi : bi;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const useIndianGrouping = currency === "INR" || language === "hi";
  const formattedWhole = formatWholeDigits(whole.toString(), useIndianGrouping);
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  const fracPart = frac === 0n ? "" : `.${String(frac).padStart(2, "0")}`;
  return `${negative ? "-" : ""}${symbol}${formattedWhole}${fracPart}`;
}

export function useAccountantScopeKey() {
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? "");
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return { schoolId, branchId, epoch };
}

export function useAccountantDashboard(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-dash", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<AccountantDashboardPayload>("/api/v1/school/finance/dashboard", { signal }),
  });
}

export function useAccountantOutstanding(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-outstanding", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<AccountantOutstandingPayload>("/api/v1/school/fees/outstanding", { signal }),
  });
}

export function useAccountantExpensesAndIncome(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-expenses", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<ExpensesAndIncomePayload>("/api/v1/school/finance/expenses", { signal }),
  });
}

export function useCreateAccountantExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      expenseCategoryId: string;
      branchId: string;
      transactionDate: string;
      amountDecimal: string;
      paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
      description: string;
      billReference?: string;
    }) => mobileApi.post("/api/v1/school/finance/expenses", payload),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function useApproveAccountantExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (target: { id: string; decision: "APPROVE" | "REJECT" }) =>
      mobileApi.post(`/api/v1/school/finance/expenses/${encodeURIComponent(target.id)}/approve`, {
        decision: target.decision,
      }),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function useAccountantAccounts(enabled = true) {
  const { schoolId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-accounts", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ accounts?: ChartOfAccountItem[] }>("/api/v1/school/accounting/accounts", {
        signal,
      }),
  });
}

export function useAccountantJournals(enabled = true) {
  const { schoolId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-journals", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ journals?: JournalEntryItem[]; items?: JournalEntryItem[] }>(
        "/api/v1/school/accounting/journals?page=1&pageSize=30",
        { signal },
      ),
  });
}

export function useAccountantReports(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-reports", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/finance/reports", { signal }),
  });
}

export function useAccountantTrialBalance(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-trial-balance", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<Record<string, unknown>>("/api/v1/school/accounting/trial-balance", { signal }),
  });
}

export function useAccountantReconciliation(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-reconciliation", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<CashbookAndBankbookPayload>("/api/v1/school/finance/reconciliation", {
        signal,
      }),
  });
}

export function useAccountantFinancialYears(enabled = true) {
  const { schoolId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-financial-years", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ financialYears?: FinancialYearItem[] }>(
        "/api/v1/school/accounting/financial-years",
        { signal },
      ),
  });
}

export function useAccountantBudgets(enabled = true) {
  const { schoolId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-budgets", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ budgets?: BudgetRowItem[] }>("/api/v1/school/finance/budgets", { signal }),
  });
}

export function useAccountantProcurement(enabled = true) {
  const { schoolId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-procurement", schoolId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<ProcurementListPayload>(
        "/api/v1/school/procurement/requisitions?limit=50",
        { signal },
      ),
  });
}

export function useAccountantFeeStructures(enabled = true) {
  const { schoolId, branchId, epoch } = useAccountantScopeKey();
  return useQuery({
    queryKey: ["accountant-fee-structures", schoolId, branchId, epoch],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<FeeStructurePayload>("/api/v1/school/fees/structures", { signal }),
  });
}

export function useCreateAccountantIncome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      category: string;
      payerName?: string;
      description: string;
      transactionDate: string;
      amountDecimal: string;
      paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
      accountId: string;
      depositAccountId?: string | null;
      branchId?: string | null;
    }) => mobileApi.post("/api/v1/school/finance/income", payload),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function useCreateFeeRefund() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      paymentId: string;
      amountDecimal: string;
      refundReason:
        | "EXCESS_PAYMENT"
        | "DUPLICATE_PAYMENT"
        | "CANCELLED_ADMISSION"
        | "SECURITY_DEPOSIT_RETURN"
        | "OTHER_AUTHORIZED";
      reasonNotes: string;
      method: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER";
    }) => mobileApi.post("/api/v1/school/fees/refunds", payload),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function useReverseFeePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { paymentId: string; reason: string }) =>
      mobileApi.post(`/api/v1/school/fees/payments/${encodeURIComponent(payload.paymentId)}/reverse`, {
        reason: payload.reason,
      }),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function useCreateJournalDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      transactionDate: string;
      branchId?: string | null;
      description: string;
      lines: Array<{
        accountId: string;
        description?: string;
        debitDecimal?: string;
        creditDecimal?: string;
      }>;
    }) => mobileApi.post("/api/v1/school/accounting/journals", payload),
    onSuccess: () => invalidateAccountant(qc),
  });
}

export function usePostJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (journalId: string) =>
      mobileApi.post(`/api/v1/school/accounting/journals/${encodeURIComponent(journalId)}/post`, {}),
    onSuccess: () => invalidateAccountant(qc),
  });
}
