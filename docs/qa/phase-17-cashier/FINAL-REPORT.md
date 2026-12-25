# Phase 17 — Cashier Portal Final QA Report

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Target Portal:** Cashier (`ACCOUNTANT` / custom fee-collection RBAC grants — verified no standalone `"CASHIER"` role key exists in `packages/permissions/src/registry/role-registry.ts`)  
**Platforms Covered:** Website (`apps/web`), PWA Shell, Android App (`apps/mobile`)

---

## 1. Executive Summary

Phase 17 audited the end-to-end Cashier workflow across Website, PWA, backend services, and Android (`apps/mobile`). Seven concrete defects (**P17-BUG-01** through **P17-BUG-07**) were discovered, repaired directly in production code, and covered by new backend, web, and mobile automated regression tests, plus one mock improvement (**P17-BUG-08**) in the Phase 21 test harness.

### Coverage & Execution Counts (Observed)
- **Automated Test Suites Executed After Final Edits:**
  - `@arclivo/mobile`: **56 / 56 test files passed (514 / 514 tests)**, including **3 / 3** new tests in `tests/phase17-cashier-mobile.test.tsx`, **9 / 9** in `tests/accountant-workflows.test.tsx`, and **7 / 7** in `tests/accountant-workspace.test.ts`; `@arclivo/mobile typecheck` exited `0`.
  - `@arclivo/finance`: **1 / 1 file passed (5 / 5 tests)**.
  - Backend Cashier Verification (`tests/phase21/phase17-cashier-backend.test.ts`): **3 / 3 tests passed**.
  - Web Cashier & Cross-Portal Suites (`tests/qa/phase17-cashier-web.test.tsx`, `ParentFinanceCenter.test.tsx`, `school-billing-gateway.service.test.ts`): **3 files, 7 tests passed (`1 + 4 + 2`)**; `@arclivo/web` TypeScript check reported `0` finance-related errors.
  - Security Suite (`vitest.security.config.ts`): **7 / 7 files passed (40 / 40 tests)**.
- **Blocked / Untested Runtimes:**
  - Live PostgreSQL + Playwright E2E Web/PWA flows: **BLOCKED** (Docker Desktop Linux engine unavailable on host).
  - Live Android APK / Emulator runtime tests: **BLOCKED** (`adb` / Android emulator unavailable on host).

---

## 2. Production Fixes Implemented

1. **Failed/Bounced Payment Guard & Full PDF/QR Receipt Generation on Verification** (`apps/web/src/server/finance/fees.service.ts` -> `verifyClaimedPayment`):
   - Blocked verifying `FAILED`, `REVERSED`, `REFUNDED`, or `CANCELLED` payments (`409 PAYMENT_NOT_VERIFIABLE`).
   - Added `creditAllocation` aggregation alongside `feePaymentAllocation` when evaluating `PAID` vs `PARTIALLY_PAID`.
   - Replaced stub receipt metadata with full `buildFeeReceiptSnapshot`, persisted A4 PDF (`saveFinancePrivateFile`), HMAC-SHA256 `qrPayload`, and `verificationCodeHash`.
2. **Repaired Dead Web Fee Collection & Receipt Desk** (`apps/web/src/features/finance/FeeManagementComponents.tsx`, `FinancePortalSections.tsx`):
   - Added `FeeCollectionDesk` and wired it into `FeePortalView` for `/portal/finance/fees/collect` and `/portal/finance/fees/receipts` with student search, live ledger fetch, `FeeCollectionDialog`, A4/80mm `ReceiptPreview`, and `Verify & Issue Receipt`.
3. **Android Cheque Collection, FIFO Multi-Invoice Allocation & Receipt PDF Link** (`apps/mobile/app/(leadership)/finance/collect.tsx`, `apps/mobile/src/features/accountant/accountant-api.ts`):
   - Added `CHEQUE` fields (`chequeNumber`, `chequeBankName`), optional invoice multi-select with pure-BigInt FIFO allocation (`computeMultiInvoiceAllocationsMinor`), `PENDING_VERIFICATION` guidance, direct Receipt PDF link, and form reset after collection.
4. **Android Cashier Student Ledger Access** (`apps/mobile/app/(leadership)/finance/ledger/[studentId].tsx`):
   - Allowed users with `fees.collect` (`caps.canCollectFees`) without dashboard overview access (`canViewFinanceDashboard`) to open student fee ledgers.
5. **Android Reconciliation & Reports Schema Alignment** (`apps/mobile/app/(accountant)/reconciliation.tsx`, `reports.tsx`, `accountant-api.ts`):
   - Aligned screens with real backend responses (`cashSessions`, `bankbooks`, `statements.incomeAndExpenditure`, `statements.trialBalance.rows`) including `VARIANCE` status flags while preserving legacy fallback keys.

---

## 3. QA Documentation Index

- [FEATURE-INVENTORY.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/FEATURE-INVENTORY.md)
- [PLATFORM-COMPARISON.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/PLATFORM-COMPARISON.md)
- [BUG-TRACKER.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/BUG-TRACKER.md)
- [UI-AUDIT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/UI-AUDIT.md)
- [PAYMENT-COLLECTION-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/PAYMENT-COLLECTION-TESTS.md)
- [PAYMENT-ACCURACY.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/PAYMENT-ACCURACY.md)
- [RECEIPT-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/RECEIPT-TESTS.md)
- [CASHBOOK-AND-CLOSING-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/CASHBOOK-AND-CLOSING-TESTS.md)
- [CROSS-PORTAL-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/CROSS-PORTAL-TESTS.md)
- [TEST-RESULTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-17-cashier/TEST-RESULTS.md)
