# Examination Marks Entry, Import & Governance

## Spreadsheet Entry & Security
- Reuses `TeacherAcademicAssignment` to restrict faculty strictly to active assigned class/subject scopes (`403 TEACHER_NOT_ASSIGNED`).
- Server-side `validateMarksEntryMutation` enforces `0 <= obtainedMarks <= maxMarks` (unless explicit component `allowNegative`), keeps missing (`null`) distinct from `0` and `ABSENT`, and blocks edits against `APPROVED` or `LOCKED` submissions.
- Bulk CSV import (`parseMarksCsv`) preserves leading zeros in admission/roll identifiers, strips formula-injection risks, and refuses to overwrite locked entries.
- PostgreSQL trigger `trg_protect_locked_marks` blocks direct SQL updates/deletes on locked marks outside audited `MarksCorrectionRequest` flows.
