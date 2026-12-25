# Phase 24 — Dashboard, Branch Comparison & Report Tests

**Scope:** `OwnerExecutiveHomeScreen`, `OwnerBranchesScreen`, `OwnerReportsScreen`, `SchoolActivityPage`, `getSchoolActivityTimeline`, and `owner-api.ts` helpers.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **OW-DASH-01** | Executive KPI rendering, widget extraction & currency privacy mask | Displays students (`840`), staff (`52`), attendance (`93%`), monthly receipts (`₹2,50,000`), and masks amounts as `₹•••••` when eye toggle pressed | `apps/mobile/tests/phase02-school-owner.test.tsx` (`62/62` mobile suite PASS) | **PASS** |
| **OW-DASH-02** | Reporting period switching (`TODAY` / `THIS_MONTH` / `THIS_SESSION`) + inline context bar (`P24-BUG-01`, `P24-BUG-04`) | Shows `"Collected Today"` (`₹1,20,000`), `"Collected This Month"` (`₹2,50,000`), `"Total Income"` (`₹3,40,000`), plus `2026-27` / `Main Campus` chips | `apps/mobile/tests/phase24-owner-enhancements.test.tsx` | **PASS** |
| **OW-BRN-01** | Multi-branch search, status filter & 2-branch comparison | Compares 2 selected branches side by side (`Main Campus` vs `North Campus`, staff counts `35` vs `17`) with `"Clear comparison"` toggle | `apps/mobile/tests/phase02-school-owner.test.tsx` | **PASS** |
| **OW-REP-01** | School-timezone attendance snapshot query in `OwnerReportsScreen` (`P24-BUG-02`) | Queries `/api/v1/school/attendance/dashboard?date=${expectedDate}` using `Asia/Kolkata` date | `apps/mobile/tests/phase24-owner-enhancements.test.tsx` | **PASS** |
| **OW-ACT-01** | Web `/portal/activity` audit timeline & 403 error boundary | Renders recorded activity for authorized Owner and denies access (`AccessDeniedState`) when `SchoolErpError(..., 403)` is thrown | `tests/qa/phase24-owner-web.test.tsx` (`1/1 PASS`) | **PASS** |
| **OW-DASH-03** | Live PostgreSQL multi-branch aggregation, report CSV/PDF exports & widget analytics | Live DB SQL execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
