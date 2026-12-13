# Internal Assessment Integration with Phase 22 Examinations

Authorized teachers may synchronize eligible LMS assignment grades into Phase 22 `AssessmentComponent` scores via `/api/v1/school/lms/internal-assessments/post`.

## Safety Boundaries
- Scores scale deterministically using exact integer hundredths arithmetic (`convertScoreToAssessmentComponent`).
- Transfers check `MarksSubmission.status` and `MarksEntry.isLocked`; locked or approved examination records raise `EXAM_MARKS_LOCKED` (`409 Conflict`), requiring Phase 22's audited `MarksCorrectionRequest` workflow rather than silent overwrites.
- Each grade row records `posted_to_exam_entry_id` to prevent duplicate postings.
