# Phase 17 Architecture — Student Promotion, Branch Transfer & Withdrawal

## Session Promotion Foundation
- Manual class-wise and bulk promotion (`previewStudentPromotions` & `executeBulkStudentPromotions`) transition eligible students between distinct unlocked academic sessions.
- **Session Lock Protection**: `runStudentTransaction(..., { requireUnlockedSessionId })` blocks promotions/enrollments into locked or completed/archived sessions (`409 SESSION_LOCKED`).
- **Idempotent Execution**: `student_promotions` enforces `UNIQUE (school_id, student_id, to_session_id)` alongside an explicit `idempotency_key` so retries or double submissions never create duplicate target-session placements.
- Decisions supported cleanly without fabricating unimplemented exam marks: `PROMOTE`, `RETAIN`, and `GRADUATE`. Prior session enrollments remain archived verbatim (`PROMOTED` / `RETAINED` / `GRADUATED`), while `students` keeps permanent identity intact.

## Branch Transfers & Withdrawals
- **Internal Branch Transfer**: Validates actor authorization on **both** origin and destination branches, closes the active session placement cleanly as `TRANSFERRED`, creates the target-branch placement, preserves prior enrollment rows, and records `student_transfers`.
- **External Transfer & Withdrawal / Graduation**: Updates `students.status` explicitly via validated transitions, records `student_status_history`, updates `activeStudents` usage counters cleanly, optionally revokes active student login access, and preserves all historical student records.
