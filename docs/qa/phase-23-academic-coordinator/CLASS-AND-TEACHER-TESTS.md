# Phase 23 — Classes, Sections, Subjects & Teacher Allocation Tests

**Scope:** `AcademicCoordinatorAcademicsScreen`, `AcademicsOverviewPage`, `listAcademicClasses`, `listClassSections`, `listSubjectsAndGroups`, `listTeacherAssignments`, and `getTeacherWorkloadSummary`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-CLS-01** | Coordinator overview loads class, section, subject, teacher allocation & overloaded faculty metrics | `getMobileAcademicCoordinatorDashboard` aggregates counts and renders tiles on `index.tsx` and Web `AcademicsOverviewPage` | `apps/mobile/tests/phase08-academic-coordinator.test.tsx`, `tests/qa/phase23-coordinator-web.test.tsx` | **PASS** |
| **AC-CLS-02** | Access to curriculum drawer & academic planning routes gated by `curriculum.view` / `academics.view` | Web `/portal/academics` renders `AccessDeniedState` without `academics.view`; Mobile `academics.tsx` hides curriculum without `curriculum.view` | `tests/qa/phase23-coordinator-web.test.tsx`, `apps/mobile/app/(academic-coordinator)/academics.tsx` | **PASS** |
| **AC-CLS-03** | Overloaded teacher detection surfaces in `Needs Review` & `Progress` tabs | `overloadedTeachers > 0` creates review alert linking to `/(leadership)/academics/workload` | `coordinator-api.ts:294`, `progress.tsx:148`, `phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-CLS-04** | Live PostgreSQL cross-session enrollment & branch teacher assignment isolation | Live DB SQL execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
