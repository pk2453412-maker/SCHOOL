# Enterprise Examination Management Architecture (Phase 22)

## Overview
Arclivo School Cloud operates a centralized, multi-tenant examination engine (`@arclivo/examinations` + `apps/web/src/server/examinations/*`) backed by PostgreSQL with composite `(id, school_id)` foreign keys, `ON DELETE RESTRICT` financial/academic record preservation, and `ENABLE` + `FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`.

## Key Entities
- `AcademicTerm`, `ExaminationType`, `Examination`, `ExaminationClass`, `ExaminationSubject`, `AssessmentComponent`
- `ExaminationPolicy`, `ExaminationPolicyVersion`, `ExaminationPolicy` snapshots bound immutably to calculation runs

## Invariants
- Never hardcodes any single education board pattern; supports `MARKS_BASED`, `GRADE_BASED`, `COMPETENCY_BASED`, `DESCRIPTIVE`, `WEIGHTED_TERM`, and `THEORY_PRACTICAL`.
- Assessment components reconcile strictly against subject maximum marks cleanly.
- Lifecycle transitions (`DRAFT -> CONFIGURED -> SCHEDULED -> SCHEDULE_PUBLISHED -> IN_PROGRESS -> MARKS_ENTRY -> MARKS_REVIEW -> RESULT_CALCULATED -> RESULT_APPROVED -> RESULT_PUBLISHED -> COMPLETED`) block unapproved publication.
