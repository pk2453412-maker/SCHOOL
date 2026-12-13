# Trial Balance, Financial Statements & Budgets (Phase 21)

## 1. Authoritative Financial Statement Pack (`packages/finance/src/reports/index.ts`)

`getTrialBalanceAndStatements` (`apps/web/src/server/finance/accounting.service.ts`) aggregates opening balances and posted `AccountingJournalLine` movements across a `FinancialYear` and optional `Branch`, building the complete accounting report pack:
- **Trial Balance (`buildTrialBalance`)**: Lists every account's code, name, opening balance, period debits/credits, closing debit/credit balance, and asserts `totalClosingDebitMinor === totalClosingCreditMinor` (`reconciles` + `discrepancyMinor`). Inconsistencies are surfaced explicitly rather than masked with balancing plugs.
- **Income & Expenditure Statement (`buildIncomeAndExpenditureStatement`)**: Summarizes `INCOME` (`4xxx`) less `EXPENSE` (`5xxx`) accounts to derive accrual-basis `netSurplusOrDeficitMinor`—distinct from raw student fee cash receipts.
- **Balance Sheet (`buildBalanceSheet`)**: Presents `ASSET`, `LIABILITY`, `EQUITY` / Fund accounts, and current period net surplus/deficit, verifying the fundamental accounting identity `Assets === Liabilities + Equity + Net Surplus` (`reconciles` boolean).
- **Cash Flow Statement (`buildCashFlowStatement`)**: Summarizes posted cash/bank (`10xx`) account inflows, outflows, and net operating cash movement reconciling with cash and bank ledger balances.

## 2. Formula-Safe Exports

- `exportTrialBalanceFile` generates `CSV`, `XLSX`, or `PDF` reports under strict `school.finance.reports.export` permission control.
- CSV/XLSX writers sanitize cells (`sanitizeSpreadsheetCell` prefixing leading `=`, `+`, `-`, `@`, tab, or CR with `'`) to prevent spreadsheet formula injection.
- Exports are persisted to private VPS storage (`FinancePrivateBucket = "exports"`) with audit logging.

## 3. School Budgets & Variance (`getBudgetsAndVariance`)

- `Budget` and `BudgetLine` allocate fiscal limits by financial year, branch, department, cost center, and `ChartOfAccount`.
- Variance queries join posted expense totals against approved limits (`actualPostedExpenseMinor`, `remainingMinor`, utilization threshold warnings) without confusing approved budget limits with bank cash balances.
