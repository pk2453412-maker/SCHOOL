# Student Daily & Bulk Attendance Architecture

- **Historical Enrollment Eligibility**: `isStudentEnrolledOnDate` verifies `enrollmentDate <= targetDate <= completionDate` and excludes `PENDING_ADMISSION` or `ARCHIVED` statuses so past registers reflect true historical class rosters.
- **Explicit States**: `NOT_MARKED`, `PRESENT`, `ABSENT`, `LATE`, `HALF_DAY`, `APPROVED_LEAVE`, `EXCUSED_ABSENCE`, `NOT_REQUIRED`.
- **Submission Lifecycle**: `DRAFT -> SUBMITTED -> FINALIZED -> LOCKED`. Unmarked records remain visibly tracked as `NOT_MARKED` and are never converted to `ABSENT` silently.
- **Confirmed Alerts Only**: `student_attendance_alerts` rows are queued with tenant-unique `dedupeKey` exclusively upon register submission (`SUBMITTED`) or `FINALIZED`, never from `DRAFT` saves or `NOT_MARKED` states.
- **Immutable Finalization**: Once finalized, direct batch overwrites fail with `409 SESSION_FINALIZED`; edits require `attendance.reopen` or an audited `attendance_correction_requests` approval.
