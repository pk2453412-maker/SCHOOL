# Phase 23 — Cross-Portal & Shared Workflow Tests

**Scope:** Shared academic lifecycle integrations across School Admin/Principal, Academic Coordinator, Examination Controller, and Teacher/Student views.

---

## 1. Cross-Portal Matrix

| Case ID | Source -> Target Workflow | Verified Contract | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-XPORT-01** | **Timetable Service <-> Web Overview & Mobile Schedule** | Draft `timetable_versions.hard_conflict_count` surfaces on Web `/portal/academics` (`Draft Hard Conflicts`) and disables premature Mobile `Publish` while `hard_conflict_count > 0`; `schedule.tsx` queries daily slots using school timezone matching server `getMobileAcademicCoordinatorDashboard` | `tests/qa/phase23-coordinator-web.test.tsx`, `apps/mobile/tests/phase23-coordinator-enhancements.test.tsx`, `timetables.tsx` | **PASS** |
| **AC-XPORT-02** | **LMS / Lesson Plans (Teacher -> Coordinator Review -> LMS Analytics)** | Coordinator reviews `SUBMITTED` teacher lesson plans (`APPROVE` / `REQUEST_CHANGES`), tracks weighted syllabus progress, and exports LMS completion metrics without hitting Principal-only `/api/v1/school/reports` | `apps/mobile/tests/phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-XPORT-03** | **Examinations (Exam Controller / Coordinator Review <-> Principal Approval)** | Coordinator reads `listMarksSubmissionsAndCorrections` via `school.exams.results.review` while final `approveResultVersion` stays reserved for `results.approve` / `school.exams.results.approve` | `tests/qa/phase23-coordinator-backend.test.ts` | **PASS** |
| **AC-XPORT-04** | **Attendance & Leave (Coordinator -> Leadership Operations)** | Authorized Coordinator navigates from `More` tab directly to `/(leadership)/attendance`, `/(leadership)/approvals`, and `/(leadership)/principal/tasks` per `route-policy.ts` | `apps/mobile/tests/phase23-coordinator-enhancements.test.tsx` | **PASS** |
| **AC-XPORT-05** | **Live E2E sync across authenticated Web, PWA & Android Emulator sessions** | Real multi-role DB & device session verification | Unavailable (Docker PostgreSQL & `adb`/emulator absent) | **BLOCKED** |
