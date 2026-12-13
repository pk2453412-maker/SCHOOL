# General Ledger, Cashbook, Bankbook & Subledgers (Phase 21)

## 1. General Ledger Engine (`getGeneralLedger` & `buildGeneralLedgerStatement`)

- Posted (`POSTED` / `REVERSED`) `AccountingJournalLine` entries are the single source of truth (`apps/web/src/server/finance/accounting.service.ts` + `packages/finance/src/accounting/index.ts`).
- `buildGeneralLedgerStatement` computes account-wise running balances respecting account normal side (`ASSET` / `EXPENSE` normal Debit; `LIABILITY` / `EQUITY` / `INCOME` normal Credit), returning opening balance, period debits, period credits, closing balance, and source transaction drill-down references (`sourceModule`, `sourceTransactionId`, `branchId`, `costCenterId`).

## 2. Student Receivable & Vendor Payable Subledger Reconciliation

- Student fee account balances (`getStudentFinancialLedger`) calculate total charges (`StudentFeeInvoice`), verified payments (`FeePayment`), unapplied advance credits (`StudentCredit`), approved concessions, and reversals dynamically—direct balance overrides are prohibited.
- Aggregate receivable control (`1100`) and payable control (`2200`, `2100`) balances tie directly back to posted double-entry lines.

## 3. Cashbook & Cash Register Sessions

- `CashRegister` and `CashRegisterSession` track cashier assignments, opening cash float, system cash movements (`CashRegisterTransaction`: `FEE_COLLECTION`, `INCOME`, `EXPENSE`, `REFUND`, `BANK_DEPOSIT`), expected closing balance, physical counted cash, and variance.
- Physical cash discrepancies are recorded explicitly for review and never trigger silent ledger adjustments.

## 4. Bank Accounts & Inter-Account Transfers

- `BankAccount` stores bank label, masked last-4 account digits, encrypted sensitive account/routing details (never online banking credentials), and maps strictly to a GL asset account (`chartAccountId`).
- `recordBankContraTransfer` moves funds between school bank accounts via balanced `CONTRA` journals (`Debit: Destination Bank`, `Credit: Source Bank`) without overstating revenue.
