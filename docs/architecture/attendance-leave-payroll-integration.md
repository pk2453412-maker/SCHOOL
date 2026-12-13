# Attendance, Leave & Phase 21 Payroll Snapshot Boundary

- **Monthly Finalization Gate**: `finalizeMonthlyEmployeeAttendance` validates all employee daily records in `(schoolId, branchId, yearMonth)` and blocks closing if `isIncompleteCheckout` or pending corrections exist unless `allowWithExceptions = true` is explicitly acknowledged.
- **Immutable Phase 21 Handoff**: Generates versioned `payroll_attendance_snapshots` rows containing integer `presentDaysHundredths`, `paidLeaveHundredths`, `unpaidLeaveHundredths`, `halfDaysHundredths`, `weeklyOffDays`, `holidayDays`, `approvedOvertimeMinutes`, and SHA-256 `snapshotHash`.
- **Strict Scope Boundary**: Phase 20 does NOT compute gross salary earnings, statutory tax/PF deductions, or generate payslips (strictly reserved for Phase 21 Payroll).
- **Cancelled Leave Reconciliation**: Cancelling previously approved leave that overlaps an already locked month restores leave balance cleanly and creates a pending `attendance_correction_requests` entry for HR reconciliation without silently overwriting finalized history.
