# Phase 17 — Cashbook, Bankbook & Day Closing Tests

**Scope:**
- Backend: `apps/web/src/server/finance/accounting.service.ts` (`getCashbookAndBankbook`) & `apps/web/src/app/api/v1/school/finance/reconciliation/route.ts`
- Web Portal: `apps/web/src/features/finance/AccountingComponents.tsx` & `/portal/finance/cashbook`, `/bankbook`, `/reconciliation`
- Android Mobile: `apps/mobile/app/(accountant)/reconciliation.tsx`, `reports.tsx`, `apps/mobile/src/features/accountant/accountant-api.ts`

---

## Cashbook & Closing Audit Findings

1. **Separation of Cash vs Non-Cash Collections:**
   - `verifyClaimedPayment` and `collectOrRecordStudentFeePaymentInTx` route `CASH` entries to the `CASH` control account (`Cash in Hand` / active `CashRegisterSession`) and `UPI`/`BANK_TRANSFER`/`CHEQUE`/`CARD` settlements to `BANK`.
   - Non-cash entries enter `PENDING_VERIFICATION` when `verifyImmediately: false` and do not post to cashbook drawers or reduce student balances before clearing.
2. **Closing Variance & Day Opening/Closing (`CashRegisterSession`):**
   - `getCashbookAndBankbook` returns `cashSessions` (`registerName`, `status`, `openingBalanceMinor`, `expectedClosingMinor`, `varianceMinor`, `requiresVarianceReview`), `bankbooks` (`bankAccountId`, `label`, `bankName`, `maskedAccount`, `closingBalanceMinor`), and `transfers`.
   - **Fixed Mismatch (P17-BUG-07):** `apps/mobile/app/(accountant)/reconciliation.tsx` previously read non-existent top-level `cashBalanceMinor` / `bankAccounts` properties. Updated to consume real `cashSessions`, sum expected closing balances, render individual cash drawer cards, display **`VARIANCE`** status indicators when `requiresVarianceReview` is true, and render `bankbooks`.

---

## Verification Matrix

| Case ID | Scenario | Verification Source | Outcome |
| :--- | :--- | :--- | :--- |
| **CB-01** | Mobile `ReconciliationScreen` renders real backend `cashSessions` (`₹12,500`), `bankbooks` (`₹45,000`), and `VARIANCE` badge | `apps/mobile/tests/phase17-cashier-mobile.test.tsx` | **PASS** |
| **CB-02** | Mobile `ReportsScreen` renders real `statements.incomeAndExpenditure` (`₹75,000` income, `₹25,000` expense, `₹50,000` net) & `trialBalance.rows` while preserving legacy test fixture compatibility | `apps/mobile/tests/phase17-cashier-mobile.test.tsx` & `tests/accountant-workflows.test.tsx` | **PASS** |
| **CB-03** | Website Cashbook register open/close workflow & variance persistence against PostgreSQL | Live PostgreSQL / Playwright unavailable | **BLOCKED** |
