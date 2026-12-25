# Phase 24 — Management Approvals & Oversight Tests

**Scope:** `OwnerExecutiveHomeScreen` Pending Approvals / Smart Alerts routing, `OwnerAlertsScreen`, `OwnerMoreScreen` module gating, and HR/Payroll/Leave/Expense oversight routes.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **OW-APP-01** | Pending approvals badge & Smart Alerts insight rendering | Home surfaces `pendingApprovalsCount` linking to `/(admin)/approvals`; `OwnerAlertsScreen` displays severity-coded analytics insights (`Attendance dip detected · 82.4%`) and expiring HR contracts | `apps/mobile/tests/phase02-school-owner.test.tsx` | **PASS** |
| **OW-APP-02** | Privileged route gating in `OwnerMoreScreen` (`P24-BUG-03`) | Omits `Employees & HR`, `Payroll`, `School Website`, `Activity History`, and `Subscription & Plan` when respective permissions are missing; renders all when authorized | `apps/mobile/tests/phase24-owner-enhancements.test.tsx` | **PASS** |
| **OW-APP-03** | Employee Self-Service separation (`My Workspace`) | Hides `My Workspace` / `My Payslips` when Owner lacks linked `employee` record; renders cleanly when linked | `apps/mobile/tests/phase02-school-owner.test.tsx` | **PASS** |
| **OW-APP-04** | Live end-to-end approval decision & separation-of-duties persistence | Real DB execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
