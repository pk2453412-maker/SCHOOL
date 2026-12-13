# Examination Security Controls (Phase 22)

## Threat Model & Enforcement
- **Multi-Tenant Isolation**: Every Phase 22 table carries `school_id`, composite `(id, school_id)` FKs, `ON DELETE RESTRICT`, and `ENABLE`/`FORCE ROW LEVEL SECURITY`.
- **Teacher Subject Scope**: `assertTeacherAssignedToExamSubject` verifies active `TeacherAcademicAssignment` rows before permitting marks entry or submission.
- **Immutability Triggers**: PL/pgSQL triggers prevent deleting/mutating published `StudentExaminationResult`, `ReportCard`, or locked `MarksEntry` rows outside audited workflows.
- **Fee Non-Blocking Policy**: `evaluateExamCandidateEligibility` strictly excludes unpaid school fees from barring exam participation or admit card generation.
- **CSV Safety**: Formula prefixes (`=`, `+`, `-`, `@`) are sanitized in all tabular exports, and leading zeros are preserved during CSV imports.
