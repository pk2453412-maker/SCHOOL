# Employee Attendance Architecture

- **Unified Identity**: Teachers (`isTeacher = true`) and non-teaching employees share the Phase 18 `employees` master table (`employee_attendance_events` + `employee_daily_attendances`), avoiding duplicated identity tables.
- **Immutable Event Log + Derived Summary**: Raw punches (`CHECK_IN`, `CHECK_OUT`, `BREAK_START`, `BREAK_END`) append to `employee_attendance_events` with idempotent unique `(school_id, source, source_event_id)` deduplication.
- **Non-Fabricated Check-Outs**: When a workday ends with an open `CHECK_IN` and zero closing `CHECK_OUT`, `calculateEmployeeShiftSummary` sets `status = INCOMPLETE_CHECK_OUT`, `isIncompleteCheckout = true`, and `lastCheckOutAt = null` rather than synthesizing fake timestamps.
- **Status Flags vs Leave**: Late minutes, early departure minutes, approved overtime minutes, and attendance statuses remain cleanly distinct attributes.
