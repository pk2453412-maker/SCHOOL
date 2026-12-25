# Phase 17 — Cross-Portal & Multi-Tenant Workflows

**Scope:** Consistency between Cashier, Parent/Student portals, Accountant reports, and strict School/Branch RBAC isolation.

---

## Cross-Portal Cases

| Flow ID | Actors Involved | Expected Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **XP-01** | Cashier collects fee -> Parent / Student ledger view | Confirmed (`VERIFIED`) collection reduces `totalOutstandingMinor`, updates `totalCollectedMinor`, and makes verified receipt available; `PENDING_VERIFICATION` UPI/Cheque does **not** reduce Parent/Student balance until verified | Verified in `tests/phase21/phase17-cashier-backend.test.ts` + `apps/web/src/features/self-service/ParentFinanceCenter.test.tsx` (4/4 PASS) | **PASS** |
| **XP-02** | Refund dual-control (Cashier / Accountant -> Finance Director) | Requester creating a refund via `createAndApproveOrCompleteRefund` cannot self-approve (`decideRefundApproval`); a distinct authorized actor approves cleanly | Verified in `tests/phase21/phase17-cashier-backend.test.ts` (`switchMockActor("user-director-a")`) | **PASS** |
| **XP-03** | Reversal preserves audit history & Accountant Trial Balance | `reverseVerifiedPayment` retains original `FeePayment` (`status = "REVERSED"`), cancels linked receipt, and posts reversal journal entries | Verified in `tests/phase21/phase17-cashier-backend.test.ts` | **PASS** |
| **XP-04** | Cashier (`fees.collect` without `school.finance.dashboard.view`) mobile ledger access | Cashier can open `/(leadership)/finance/ledger/[studentId]` to check dues or reprint receipts (fixed P17-BUG-06) | Verified in `apps/mobile/tests/phase17-cashier-mobile.test.tsx` | **PASS** |
| **XP-05** | Tenant isolation across Schools (`SCHOOL_A` vs `SCHOOL_B`) | School B actor attempting `getStudentFinancialLedger(studentA)` is denied | Verified in `tests/phase21/phase17-cashier-backend.test.ts` + security suite (`vitest.security.config.ts`: 7 files, 40/40 PASS) | **PASS** |
| **XP-06** | Parent online sandbox gateway payment -> Cashier dashboard live DB sync | Signed gateway webhook confirms payment across live Web, PWA & Android APK | `school-billing-gateway.service.test.ts` (2/2 PASS); live DB & E2E webhook replay **BLOCKED** | **PARTIALLY VERIFIED** |
