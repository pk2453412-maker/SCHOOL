# Phase 23 — Academic Coordinator Permission & Route Guard Tests

**Scope:** `packages/permissions/src/registry/role-registry.ts`, `apps/mobile/src/navigation/route-policy.ts`, `apps/mobile/app/(academic-coordinator)/more.tsx`, and backend service permission guards.

---

## 1. Access Control Matrix

| Case ID | Check | Observed Result | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-PERM-01** | Default `ACADEMIC_COORDINATOR` RBAC grants & exclusions (`role-registry.ts`) | Grants `academics.view`, `timetable.publish`, `timetable.manage_substitutions`, `school.lms.lesson_plans.approve`, `leave.approve`, `attendance.reports`, `school.exams.results.review`; excludes `results.approve`, `results.publish`, `school.finance.*`, `school.update` | `tests/qa/phase23-coordinator-backend.test.ts` (`2/2 PASS`) | **PASS** |
| **AC-PERM-02** | Dedicated route group authorization & isolation (`route-policy.ts`) | Allows `/(academic-coordinator)/**` & authorized `/(leadership)/academics/*`; denies `/(principal)`, `/(vice-principal)`, `/(admin)`, `/(owner)`, `/(accountant)`, `/(platform)` and non-coordinator `TEACHER` tokens | `apps/mobile/tests/phase08-academic-coordinator.test.tsx` (`61/61` mobile suite PASS) | **PASS** |
| **AC-PERM-03** | Mobile `More` tab dynamic permission gating (`P23-BUG-02`) | Shows `Attendance`, `Approvals`, and `Tasks` in EN & HI when authorized; hides `Attendance` & `Approvals` cleanly when omitted; hides `My Workspace` without employee identity and hides `My Payslips` without payroll permission | `apps/mobile/tests/phase23-coordinator-enhancements.test.tsx`, `phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-PERM-04** | Core RBAC policy evaluator, storage, auth & security release gates | All 7 security gate suites (`40` assertions) pass after final edits | `pnpm exec vitest run --config vitest.security.config.ts` | **PASS** |
| **AC-PERM-05** | Live PostgreSQL multi-tenant RLS & session enforcement | Live SQL check | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
