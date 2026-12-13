# Bank Reconciliation Architecture (Phase 21)

## 1. Statement Ingestion & Validation (`importBankStatementAndSuggestMatches`)

Implemented across `@arclivo/finance/reconciliation` and `apps/web/src/server/finance/accounting.service.ts`:
- Parses controlled CSV and Excel (`xlsx`) bank statements (`parseFinanceCsv` / `parseSpreadsheetImport`).
- Persists raw uploaded file privately via `@arclivo/storage` (`FinancePrivateBucket = "bank-statements"`), linking a `BankStatement` record tied to a `BankAccount` and tenant `schoolId`.
- Computes per-row SHA-256 deduplication fingerprints across `[bankAccountId, txDate, amount, bankReference]` (`BankStatementTransaction`) so overlapping statement uploads never duplicate statement lines.

## 2. Match Suggestion & Confirmation Workflow (`confirmBankReconciliation`)

- `suggestBankMatches` scores candidate posted GL bank lines (`1020 Bank Accounts`), verified `FeePayment` references, `ExpenseRecord` payouts, and `BankTransfer` records within configurable date windows and minor-unit amounts.
- Suggested matches remain strictly advisory until an authorized finance officer reviews matched/unmatched rows and executes `confirmBankReconciliation` (`school.finance.reconcile`).
- Uncertain bank rows are never auto-posted as verified fee payments or cleared income without review.
- `BankReconciliation` retains historical reconciliation snapshots, unmatched counts, and audit metadata.
