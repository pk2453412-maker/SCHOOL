# Phase 22 — Permissions & Privacy Boundary Tests

**Scope:** Role registry (`packages/permissions/src/registry/role-registry.ts`), student/employee sensitive access guards (`student-core.service.ts`, `hrms-employee.service.ts`), self-service isolation (`student-portal.service.ts`, `teacher-portal.service.ts`), hostel sensitive permissions, and security release gates.

---

## 1. Security & Access-Control Matrix

| Case ID | Check | Observed Result | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **CS-PRIV-01** | Standalone `COUNSELLOR` / `COUNSELOR` role key presence | Verified across all 28 default role templates: no standalone Counsellor role key exists | `packages/permissions/src/registry/role-registry.ts` | **PASS** |
| **CS-PRIV-02** | `StudentProfile.notes` & sensitive health update guard | Read redacts `notes`, `medical_alert_summary`, `allergies_summary`, `dietary_notes`, `blood_group` without `students.view_sensitive`; updates without it throw `403 SENSITIVE_HEALTH_UPDATE_FORBIDDEN`; `studentUpdateSchema` is `.strict()` and omits `notes` | `tests/qa/phase19-health-privacy-backend.test.ts`, `student-core.service.ts`, `packages/students/src/schemas/index.ts` | **PASS** |
| **CS-PRIV-03** | Student self-service (`getOwnStudentExtendedProfile`) isolation | Selects only `{ bloodGroup, nationality, motherTongue }` from `studentProfile` — never returns `notes`, `medicalAlertSummary`, `allergiesSummary`, or `dietaryNotes` | `apps/web/src/server/workspace/student-portal.service.ts:325-330` | **PASS** (Code audit) |
| **CS-PRIV-04** | Teacher scoped student profile (`getTeacherScopedStudentProfile`) isolation | Exposes attendance, assigned-subject assignment grades, published results, and assessment remarks only; never selects `student_profiles.notes` | `apps/web/src/server/workspace/teacher-portal.service.ts:695-785` | **PASS** (Code audit) |
| **CS-PRIV-05** | Confidential `WELFARE` / `MEDICAL` alert suppression without `hostel.manage_sensitive` | `importantAlerts` omits `PENDING_WELFARE` when caller only has `hostel.view` / `hostel.manage_operations` | `tests/qa/phase19-health-privacy-backend.test.ts` (`3/3 PASS`) | **PASS** |
| **CS-PRIV-06** | Core ERP security & document studio release gates | All 7 security gate suites (`40` assertions) pass after final edits | `pnpm exec vitest run --config vitest.security.config.ts` | **PASS** |
| **CS-PRIV-07** | Live multi-tenant session & RLS isolation against PostgreSQL | Live SQL execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
