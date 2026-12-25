# Phase 23 — Syllabus, Lesson Planning & LMS Review Tests

**Scope:** `AcademicCoordinatorLessonPlansScreen`, `AcademicCoordinatorSyllabusScreen`, `AcademicCoordinatorLmsResourcesScreen`, `AcademicCoordinatorQuestionBankScreen`, and `AcademicCoordinatorProgressScreen`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-SYL-01** | Lesson plan approval & revision request validation | Rejects empty revision feedback; sends `APPROVE` / `REQUEST_CHANGES` with confirmation dialog to `/api/v1/school/lms/lesson-plans/:id/review` | `apps/mobile/tests/phase08-academic-coordinator.test.tsx` (`61/61` mobile suite PASS) | **PASS** |
| **AC-SYL-02** | Weighted syllabus completion & `<50%` behind-schedule filter | `computeSyllabusCompletionDisplay` aggregates topic/summary completion and isolates delayed tracks under `Behind (<50%)` filter | `syllabus.tsx`, `coordinator-api.ts:323`, `phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-SYL-03** | Assignment submission grading validation & Course publication confirmation | Validates numeric marks range, sends grade payload, and confirms course publish toggle | `lms-resources.tsx`, `phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-SYL-04** | Question bank answer visibility guard (`school.lms.questions.view_answers`) & Quiz publish | Correct option indicator hidden when answer permission is omitted; quiz publish confirms cleanly | `question-bank.tsx`, `phase08-academic-coordinator.test.tsx` | **PASS** |
| **AC-SYL-05** | Live PostgreSQL LMS course/quiz attempt analytics | Real DB execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
