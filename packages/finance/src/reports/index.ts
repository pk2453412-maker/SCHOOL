import type { TrialBalanceRow } from "../types/index";
import { buildTrialBalance } from "../accounting/index";
import type { FinanceAccountType } from "../types/index";

export interface FinancialStatementAccountSummary {
  accountId: string;
  accountCode: string;
  accountName: string;
  amountMinor: bigint;
}

export interface IncomeAndExpenditureReport {
  basisNote: string;
  incomeAccounts: FinancialStatementAccountSummary[];
  expenseAccounts: FinancialStatementAccountSummary[];
  totalIncomeMinor: bigint;
  totalExpenseMinor: bigint;
  netSurplusOrDeficitMinor: bigint;
}

export interface BalanceSheetReport {
  assets: FinancialStatementAccountSummary[];
  liabilities: FinancialStatementAccountSummary[];
  equityAndFunds: FinancialStatementAccountSummary[];
  currentPeriodSurplusOrDeficitMinor: bigint;
  totalAssetsMinor: bigint;
  totalLiabilitiesAndEquityMinor: bigint;
  reconciles: boolean;
  discrepancyMinor: bigint;
}

export interface CashFlowReport {
  operatingInflowsMinor: bigint;
  operatingOutflowsMinor: bigint;
  netOperatingCashFlowMinor: bigint;
  openingCashAndBankMinor: bigint;
  closingCashAndBankMinor: bigint;
  reconcilesWithCashAndBankAccounts: boolean;
}

function closingSignedNormalBalance(row: TrialBalanceRow): bigint {
  const drMinusCr = row.closingDebitMinor - row.closingCreditMinor;
  if (row.type === "ASSET" || row.type === "EXPENSE") return drMinusCr;
  return -drMinusCr;
}

export function buildIncomeAndExpenditureStatement(
  trialRows: readonly TrialBalanceRow[],
  basis: "ACCRUAL" | "CASH" = "ACCRUAL",
): IncomeAndExpenditureReport {
  const incomeAccounts: FinancialStatementAccountSummary[] = [];
  const expenseAccounts: FinancialStatementAccountSummary[] = [];
  let totalIncomeMinor = 0n;
  let totalExpenseMinor = 0n;

  for (const row of trialRows) {
    if (row.type === "INCOME") {
      const amt = closingSignedNormalBalance(row);
      totalIncomeMinor += amt;
      incomeAccounts.push({
        accountId: row.accountId,
        accountCode: row.accountCode,
        accountName: row.accountName,
        amountMinor: amt,
      });
    } else if (row.type === "EXPENSE") {
      const amt = closingSignedNormalBalance(row);
      totalExpenseMinor += amt;
      expenseAccounts.push({
        accountId: row.accountId,
        accountCode: row.accountCode,
        accountName: row.accountName,
        amountMinor: amt,
      });
    }
  }

  return {
    basisNote:
      basis === "ACCRUAL"
        ? "Prepared on Accrual Basis from posted double-entry general ledger accounts (not raw cash collections)."
        : "Prepared on Cash Basis from posted general ledger accounts.",
    incomeAccounts,
    expenseAccounts,
    totalIncomeMinor,
    totalExpenseMinor,
    netSurplusOrDeficitMinor: totalIncomeMinor - totalExpenseMinor,
  };
}

export function buildBalanceSheetReport(
  trialRows: readonly TrialBalanceRow[],
  netSurplusOrDeficitMinor: bigint,
): BalanceSheetReport {
  const assets: FinancialStatementAccountSummary[] = [];
  const liabilities: FinancialStatementAccountSummary[] = [];
  const equityAndFunds: FinancialStatementAccountSummary[] = [];

  let totalAssetsMinor = 0n;
  let totalLiabilitiesMinor = 0n;
  let totalEquityMinor = 0n;

  for (const row of trialRows) {
    const amt = closingSignedNormalBalance(row);
    const entry = {
      accountId: row.accountId,
      accountCode: row.accountCode,
      accountName: row.accountName,
      amountMinor: amt,
    };
    if (row.type === "ASSET") {
      totalAssetsMinor += amt;
      assets.push(entry);
    } else if (row.type === "LIABILITY") {
      totalLiabilitiesMinor += amt;
      liabilities.push(entry);
    } else if (row.type === "EQUITY") {
      totalEquityMinor += amt;
      equityAndFunds.push(entry);
    }
  }

  const totalLiabilitiesAndEquityMinor =
    totalLiabilitiesMinor + totalEquityMinor + netSurplusOrDeficitMinor;
  const discrepancyMinor = totalAssetsMinor - totalLiabilitiesAndEquityMinor;

  return {
    assets,
    liabilities,
    equityAndFunds,
    currentPeriodSurplusOrDeficitMinor: netSurplusOrDeficitMinor,
    totalAssetsMinor,
    totalLiabilitiesAndEquityMinor,
    reconciles: discrepancyMinor === 0n,
    discrepancyMinor,
  };
}

export function buildCashFlowFromPostedJournals(input: {
  cashAndBankAccountIds: ReadonlySet<string>;
  openingCashAndBankMinor: bigint;
  postedLines: readonly {
    accountId: string;
    debitMinor: bigint;
    creditMinor: bigint;
    isContraBetweenCashAccounts?: boolean;
  }[];
  actualClosingCashAndBankMinor: bigint;
}): CashFlowReport {
  let operatingInflowsMinor = 0n;
  let operatingOutflowsMinor = 0n;

  for (const line of input.postedLines) {
    if (!input.cashAndBankAccountIds.has(line.accountId)) continue;
    if (line.isContraBetweenCashAccounts) continue;
    operatingInflowsMinor += line.debitMinor;
    operatingOutflowsMinor += line.creditMinor;
  }

  const netOperatingCashFlowMinor = operatingInflowsMinor - operatingOutflowsMinor;
  const derivedClosing = input.openingCashAndBankMinor + netOperatingCashFlowMinor;

  return {
    operatingInflowsMinor,
    operatingOutflowsMinor,
    netOperatingCashFlowMinor,
    openingCashAndBankMinor: input.openingCashAndBankMinor,
    closingCashAndBankMinor: derivedClosing,
    reconcilesWithCashAndBankAccounts: derivedClosing === input.actualClosingCashAndBankMinor,
  };
}

export function buildFullFinancialStatementPack(input: {
  accounts: readonly {
    id: string;
    code: string;
    name: string;
    type: FinanceAccountType;
    openingDebitMinor?: bigint;
    openingCreditMinor?: bigint;
  }[];
  postedLines: readonly {
    accountId: string;
    debitMinor: bigint;
    creditMinor: bigint;
  }[];
  cashAndBankAccountIds: ReadonlySet<string>;
  basis?: "ACCRUAL" | "CASH";
}) {
  const trialBalance = buildTrialBalance(input.accounts, input.postedLines);
  const incomeAndExpenditure = buildIncomeAndExpenditureStatement(
    trialBalance.rows,
    input.basis ?? "ACCRUAL",
  );
  const balanceSheet = buildBalanceSheetReport(
    trialBalance.rows,
    incomeAndExpenditure.netSurplusOrDeficitMinor,
  );

  let openingCashAndBankMinor = 0n;
  let actualClosingCashAndBankMinor = 0n;
  for (const row of trialBalance.rows) {
    if (!input.cashAndBankAccountIds.has(row.accountId)) continue;
    openingCashAndBankMinor += row.openingDebitMinor - row.openingCreditMinor;
    actualClosingCashAndBankMinor += row.closingDebitMinor - row.closingCreditMinor;
  }

  const cashFlow = buildCashFlowFromPostedJournals({
    cashAndBankAccountIds: input.cashAndBankAccountIds,
    openingCashAndBankMinor,
    postedLines: input.postedLines,
    actualClosingCashAndBankMinor,
  });

  return {
    trialBalance,
    incomeAndExpenditure,
    balanceSheet,
    cashFlow,
    accountingConsistent: trialBalance.reconciles && balanceSheet.reconciles,
  };
}
