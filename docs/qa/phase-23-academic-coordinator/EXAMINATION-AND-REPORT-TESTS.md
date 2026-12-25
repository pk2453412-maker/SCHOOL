# Phase 23 — Examinations, Analytics & Report Export Tests

**Scope:** `AcademicCoordinatorReportsScreen`, `examinations-queries.service.ts`, `marks-results.service.ts`, `LeadershipExaminationsScreen`, and `/api/v1/school/{academics,lms}/reports`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-EXM-01** | Coordinator exam review queue read permission (`school.exams.results.review`) | `listMarksSubmissionsAndCorrections()` allows coordinator inspection under `school.exams.results.review` | `tests/qa/phase23-coordinator-backend.test.ts` (`2/2 PASS`) | **PASS** |
| **AC-EXM-02** | Principal / Controller final approval boundary preserved | `approveResultVersion()` rejects `ACADEMIC_COORDINATOR` with `403 FORBIDDEN` when `results.approve` / `school.exams.results.approve` are absent | `tests/qa/phase23-coordinator-backend.test.ts` (`2/2 PASS`) | **PASS** |
| **AC-EXM-03** | Operational Reports avoids unauthorized `school.reports.view` call | Coordinator lacking `school.reports.view` falls back to `Operational Reports` (`/academics/reports`, `/lms/analytics`, `/attendance/dashboard` with school timezone date) without hitting `403 /api/v1/school/reports` | `apps/mobile/tests/phase08-academic-coordinator.test.tsx`, `reports.tsx` | **PASS** |
| **AC-EXM-04** | Offline boundary on confidential exam locking/publishing | `isExamActionAllowedOffline()` returns `false` for `MARKS_LOCK`, `RESULT_APPROVE`, `RESULT_PUBLISH`, `QUESTION_PAPER_APPROVE` | `tests/qa/phase13-exam-permissions.test.ts` (`2/2 PASS`) | **PASS** |
| **AC-EXM-05** | Live Excel/CSV report file streaming & report card PDF rendering | Real DB & stream execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
