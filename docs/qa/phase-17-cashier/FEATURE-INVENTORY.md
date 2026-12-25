# Phase 17 — Cashier Portal Feature Inventory

**Target Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 17 (Cashier Portal — Website + PWA + Android App)  
**Discovery Basis:** Direct inspection of `packages/permissions/src/registry/role-registry.ts`, Web routes (`apps/web/src/app/(portal)/portal/finance/**`), API routes (`apps/web/src/app/api/v1/school/fees/**`, `apps/web/src/app/api/v1/school/finance/**`), Backend services (`apps/web/src/server/finance/fees.service.ts`, `accounting.service.ts`), and Mobile workspaces (`apps/mobile/app/(accountant)/**`, `apps/mobile/app/(leadership)/finance/**`).

---

## 1. Role & Permission Discovery

Verification against `packages/permissions/src/registry/role-registry.ts` (all 26 platform/school roles) confirms there is **no standalone `"CASHIER"` role key** in Arclivo School Cloud. Cashier duties are fulfilled through:
- **`ACCOUNTANT`** (and **`SCHOOL_OWNER` / `SCHOOL_ADMIN` / `BRANCH_ADMIN`**, or school-configured custom staff roles) holding counter collection and treasury grants.
- **Core Cashier Capabilities Mapped in Codebase:**
  - `fees.view` / `school.fees.view`: View student financial ledgers and outstanding fee summaries.
  - `fees.collect` / `school.fees.collect`: Collect student fees (`CASH`, `UPI`, `BANK_TRANSFER`, `CHEQUE`, `CARD`), record invoice allocations / advance credits.
  - `school.fees.verify_payment`: Verify claimed UPI/Bank/Cheque settlements and transition cheques (`RECEIVED -> DEPOSITED -> CLEARED / RETURNED / CANCELLED`).
  - `school.fees.issue_receipt`: Generate A4 and `COMPACT_80MM` PDF receipts with QR payload signature verification.
  - `fees.refund` / `school.fees.refund`: Request student refunds (dual-control separation of duties prevents self-approval; requires `school.fees.approve_refund` by a distinct actor).
  - `school.fees.reverse_payment`: Reverse verified payments (preserves original `FeePayment`, marks `REVERSED`, cancels linked receipt, and posts reversal journal).
  - `school.finance.reconcile`: Cashbook registers, bankbooks, and opening/closing variance review.

---

## 2. Website Portal Inventory (`apps/web`)

| Group | Route / Entrypoint | Backend API / Service | Cashier Scope & Current Status |
| :--- | :--- | :--- | :--- |
| Finance Home | `/portal/finance` | `/api/v1/school/finance/dashboard` | Summary KPIs, collection totals, overdue fees (`FinanceDashboard.tsx`) |
| Fee Collection | `/portal/finance/fees/collect` | `POST /api/v1/school/fees/payments`, `GET /api/v1/school/fees/students/[id]/ledger` | **Repaired in Phase 17:** `FeeCollectionDesk` wired into `FeePortalView` (`FinancePortalSections.tsx`) with live student search, ledger load, `FeeCollectionDialog`, and `PENDING_VERIFICATION` verify action |
| Fee Receipts | `/portal/finance/fees/receipts` | `GET /api/v1/school/fees/receipts/[id]/pdf`, `POST /api/v1/school/fees/payments/[id]/verify` | **Repaired in Phase 17:** Wired to `FeeCollectionDesk` (`ReceiptPreview` A4 PDF & Compact 80mm thermal PDF + reprint support) |
| Student Ledger & Outstanding | `/portal/finance/fees/outstanding` | `GET /api/v1/school/fees/outstanding` | Aging buckets & student overdue directory (`FeePortalView`) |
| Refunds | `/portal/finance/fees/refunds` | `GET/POST /api/v1/school/fees/refunds`, `POST /api/v1/school/fees/refunds/[id]/approve` | Refund request creation & dual-control approval queue |
| Fee Structures / Categories / Discounts / Installments / Scholarships / Invoices / Assignments / Reminders | `/portal/finance/fees/*` | `/api/v1/school/fees/structures`, `/assignments`, `/invoices/generate` | Setup/admin fee workflows (shared under `/portal/finance/fees/*`) |
| Cashbook & Daily Sessions | `/portal/finance/cashbook` | `getCashbookAndBankbook` | Register sessions (`OPEN`/`CLOSED`), expected closing minor, variance review |
| Bankbook & Reconciliation | `/portal/finance/bankbook`, `/portal/finance/reconciliation` | `GET /api/v1/school/finance/reconciliation` | Bank closing balances, transfers, cash registers |
| Finance Reports | `/portal/finance/reports` | `GET /api/v1/school/finance/reports` | Statements (Income & Expenditure, Trial Balance, Balance Sheet), collections & aging |
| Non-Fee Income & Expenses | `/portal/finance/income`, `/portal/finance/expenses` | `/api/v1/school/finance/income`, `/expenses` | Dual-control expense approvals and miscellaneous receipts |

---

## 3. PWA Support (`apps/web/public/sw.js` & Web App Manifest)

- Installable PWA served from `apps/web` (`manifest.webmanifest` + Service Worker caching static shell assets).
- Cashier routes under `/portal/finance/*` rely on Web UI inside the PWA shell with online API mutations (receipt PDF download triggers authenticated `/api/v1/school/fees/receipts/[id]/pdf`).
- Live PWA browser installation and offline cache transition are **BLOCKED** on this host due to PostgreSQL unavailability for authenticated portal sessions.

---

## 4. Mobile App Workspace Inventory (`apps/mobile`)

| Route | Tab / Role Workspace | Capabilities Guard | Purpose & Phase 17 Notes |
| :--- | :--- | :--- | :--- |
| `/(accountant)/index` | Bottom Tab 1 (`Home`) | `ACCOUNTANT` role | Today's & period collection KPIs, collection rate, overdue spotlight |
| `/(accountant)/fees` | Bottom Tab 2 (`Fees`) | `fees.view` / `ACCOUNTANT` | Outstanding fee queue & fee structures; navigates to student ledger |
| `/(accountant)/accounts` | Bottom Tab 3 (`Accounts`) | `school.accounting.*` | Expenses, non-fee income, journal vouchers (`Post Journal`) |
| `/(accountant)/reports` | Bottom Tab 4 (`Reports`) | `canViewFinanceReports` | **Fixed in Phase 17:** Reads live `statements.incomeAndExpenditure`, `trialBalance.rows`, `cashSessions`, and `bankbooks` |
| `/(accountant)/more` | Bottom Tab 5 (`More`) | `ACCOUNTANT` role | Shortcuts to Collect Fee, Refunds, Reconciliation, Budgets, Procurement & Employee Self-Service |
| `/(leadership)/finance/collect` | Modal / Workflow | `canCollectFees` | **Upgraded in Phase 17:** Added `CHEQUE` (`chequeNumber`, `chequeBankName`), FIFO multi-invoice allocation selector, `PENDING_VERIFICATION` notice, and Receipt PDF link |
| `/(leadership)/finance/ledger/[studentId]` | Detail Screen | `canViewFinanceDashboard \|\| canCollectFees` | **Fixed in Phase 17:** Accessible to Cashiers holding `fees.collect` without `school.finance.dashboard.view` |
| `/(accountant)/reconciliation` | Sub-route | `ACCOUNTANT` / `school.finance.reconcile` | **Fixed in Phase 17:** Displays real `cashSessions` (expected closing, `VARIANCE` badge) & `bankbooks` |
| `/(accountant)/refunds` | Sub-route | `fees.refund` / `fees.approve_refund` | Lists refund requests & enforces separation-of-duties approval actions |
| `/(accountant)/add-income`, `add-expense`, `budgets`, `procurement`, `journal-create` | Sub-routes | Accounting permissions | Supporting treasury and voucher workflows |
