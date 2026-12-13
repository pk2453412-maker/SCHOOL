# Locked Marks Corrections & Rechecking Architecture

## Audited Corrections & Revaluation
- `MarksCorrectionRequest` enables authorized staff to propose changes to locked `MarksEntry` entries with mandatory justification; self-approval is disallowed (`SELF_APPROVAL_FORBIDDEN`).
- Approved corrections set transaction-local `app.marks_correction_override` safely inside `runExaminationsTransaction`, record an immutable `MarksEntryRevision`, and require recalculation + re-approval of results.
- `RecheckingApplication` tracks student/guardian review submissions through `SUBMITTED -> UNDER_REVIEW -> REVIEW_COMPLETED -> NO_CHANGE | CORRECTION_APPROVED -> CLOSED`.
