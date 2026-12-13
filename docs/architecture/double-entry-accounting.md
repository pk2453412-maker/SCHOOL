# Double-Entry Accounting Engine (Phase 21)

## 1. Chart of Accounts (`ChartOfAccount`)

Each school manages an independent hierarchical Chart of Accounts (`chart_of_accounts`) seeded on initialization (`DEFAULT_SCHOOL_CHART_OF_ACCOUNTS` in `packages/finance/src/accounting/index.ts`):
- **ASSETS (`1xxx`)**: `1010` Cash in Hand, `1020` Bank Accounts, `1100` Student Fee Receivables, `1200` Advances to Employees.
- **LIABILITIES (`2xxx`)**: `2010` Student Advance Payments, `2020` Student Refundable Deposits, `2100` Employee Salary Payable, `2110` Statutory & Tax Payable, `2200` Vendor Accounts Payable.
- **EQUITY / FUNDS (`3xxx`)**: `3010` Accumulated Funds & Opening Capital, `3020` Restricted Grant Funds.
- **INCOME (`4xxx`)**: `4010` Tuition Fee Income, `4020` Transport Fee Income, `4100` Donations, Grants & Event Income.
- **EXPENSES (`5xxx`)**: `5010` Staff Salaries & Benefits Expense, `5020` Administrative & Operating Expense, `5030` Fee Concessions & Discounts.

Invariants enforced at application and database layers:
- Account codes are unique per `schoolId`.
- Circular parent hierarchies are rejected.
- Accounts with posted journal lines or protected `isSystemAccount` flags cannot be deleted or deactivated (`deactivateChartOfAccount`).

## 2. Accounting Journals & Balanced Line Enforcement

- `validateJournalLines` (`packages/finance/src/accounting/index.ts`) rejects empty entries, single-line entries, negative debit/credit values, zero lines, lines carrying both debit and credit simultaneously, and any entry where `sum(debitMinor) !== sum(creditMinor)`.
- Lifecycle states (`AccountingJournalStatus`): `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `POSTED`, `REVERSED`, `CANCELLED`.
- System postings (`postSystemJournalInTx`) enforce composite uniqueness `[schoolId, sourceModule, sourceId, idempotencyKey]` so retries never duplicate postings.

## 3. Database Immutability & Financial Periods

- `FinancialYear` and 12 monthly `AccountingPeriod` rows track `OPEN`, `UNDER_REVIEW`, `CLOSED`, and `REOPENED` statuses independently from academic sessions.
- `assertPeriodAllowsPosting` rejects ordinary postings into `CLOSED` or `UNDER_REVIEW` periods; period closure locks rows (`FOR UPDATE`) and blocks closing if unposted drafts exist; reopening requires an audited `reason`.
- PostgreSQL PL/pgSQL triggers (`prevent_posted_journal_mutation` and `prevent_posted_journal_line_mutation` in `20261224000100_finance_accounting_payroll/migration.sql`) prohibit destructive updates/deletes on posted ledger rows—corrections must create linked reversal entries (`reverseAccountingJournal`).

## 4. Non-Fee Income, Expenses & Accounts Payable

- `IncomeRecord` distinguishes `restrictedGrant` funds from unrestricted school income and rejects inter-account bank transfers as income (`assertValidIncomeRecordPolicy`).
- `ExpenseRecord` + `ExpenseApproval` enforce configurable approval thresholds (`determineRequiredExpenseApprovalLevels`), dual control preventing self-approval (`assertExpenseApprovalAllowed`), and separation of `APPROVED` vs. `PAID` (`payApprovedExpense`).
- `Vendor`, `VendorBill`, and `VendorPayment` maintain accounts payable reconciliation consistent with `2200 Vendor Accounts Payable`.
