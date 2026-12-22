# 04 — Connected ERP, Live QA & Security Boundary Report

## Phase 2 Live QA Evidence (Executed 2026-12-21T11:57Z against `http://127.0.0.1:3005`, `arclivo_qa`)
Artifact: `artifacts/qa/accountant-mobile-phase2/accountant-erp-results.json`
- **Total:** `26 / 26 PASS` (0 failed)
- **Accountant APIs (15/15 HTTP 200):** Finance Dashboard, Outstanding Fees, Fee Structures, Expenses & Income, Chart of Accounts, Journals List, Trial Balance, Finance Reports, Bank & Cash Reconciliation, Financial Years, Budgets, Payroll Periods & Runs, Employee Self-Service Profile/Leave/Payslips.
- **Connected ERP Dashboards (5/5 HTTP 200):** Student, Parent, School Admin, Principal, HR.
- **RBAC Boundaries (3/3 PASS):**
  - Accountant blocked from Student dashboard (`403`)
  - Accountant blocked from Parent dashboard (`403`)
  - Accountant blocked from unpermitted procurement requisitions (`403`)
- **Web↔Android Exact Monetary Parity (1/1 PASS):** Identical `currency`, `feesCollectedTodayMinor`, `totalOutstandingMinor`, `totalOverdueMinor` between Web Cookie and Android Bearer sessions.
- **Double-Entry Trial Balance Equality (1/1 PASS):** `totalDebitMinor === totalCreditMinor` (`0 === 0` in seeded empty ledger).
- **Backend Validation (1/1 PASS):** Unbalanced manual journal draft rejected (`400`).

## Phase 3 Live Script Status
- Prepared comprehensive Phase 3 script: `scripts/qa/accountant-phase3-qa.mjs` (adds CSV/XLSX/PDF Trial Balance export buffer verification, Student Ledger + Receipt `%PDF` magic-byte check, Librarian connected dashboard check, negative/3-decimal fee amount rejection checks, and Student blocked from finance dashboard check).
- **Execution status during Phase 3 turn:** **BLOCKED (Environment)** — Docker Desktop engine was not running (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.`) and host free RAM was `2.74 GB`, so `arclivo-qa-qa-postgres-1` (`55433`) / `arclivo-qa-qa-redis-1` (`56380`) were intentionally not started concurrently.
- Run once Docker Desktop is started:
  1. Start scratch QA server on port `3005`.
  2. Execute `node scripts/qa/accountant-phase3-qa.mjs`.

## Security & Isolation Guarantees Verified by Unit/Component Tests
- `WorkspaceRouteGuard group="ACCOUNTANT"` blocks Student/Teacher sessions and redirects out of `/(accountant)`.
- Multi-role `SCHOOL_ADMIN + ACCOUNTANT` accounts stay on `/(admin)`; pure `ACCOUNTANT` routes to `/(accountant)`.
- Personal employee services (`attendance`, `leave`, `payslips`) remain strictly isolated from school accounting menus.
- Zero production DB mutations, zero live payment gateway charges, zero passwords printed or committed.
