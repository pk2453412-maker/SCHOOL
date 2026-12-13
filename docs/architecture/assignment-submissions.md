# Assignment Submissions, Revisions & Late Policies

Student work (`lms_assignment_submissions`) records every save, submission, or resubmission inside append-only revisions (`lms_submission_revisions`, protected from hard-deletion via database trigger `trg_preserve_lms_assignment_submissions`).

## Integrity Rules
- Duplicate submissions are prevented via `idempotency_key` (`@unique([schoolId, idempotencyKey])`) and `(schoolId, assignmentId, studentId)`.
- Server timestamps (`classifySubmissionTiming`) evaluate deadlines against `dueAt` and `gracePeriodMinutes`, rejecting unapproved post-deadline submissions when `allowLateSubmission = false`.
- Returning a submission (`RETURNED`) preserves every prior student revision cleanly.
