# Attendance Corrections & Audit Integrity

- **Immutable Raw History**: Raw check-in/out punches in `employee_attendance_events` are append-only; approving a correction updates derived `student_daily_attendances` / `employee_daily_attendances` summaries while appending a traceable review note and preserving raw punch timestamps untouched.
- **Window & Separation Enforcement**: `createAttendanceCorrectionRequest` enforces effective `AttendancePolicy.correctionWindowDays`, requires `attendance.approve` on a distinct reviewer (`SELF_APPROVAL_BLOCKED` unless `attendance.manage_policies`), and logs `ATTENDANCE_CORRECTION_REQUESTED`, `ATTENDANCE_CORRECTION_APPROVED`, and `MONTHLY_ATTENDANCE_PERIOD_REOPENED` in `audit_logs` cleanly with zero PII keys.
