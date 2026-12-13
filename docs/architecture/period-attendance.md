# Period-Wise Attendance & Daily Reconciliation

- **Timetable Binding**: `student_period_attendances` links strictly to Phase 19 `timetable_entries`, `timetable_version_id`, `subject_id`, optional `teaching_group_id`, and conductor `employee_id`.
- **Elective Teaching Group Guard**: When a timetable entry targets a `teachingGroupId`, `markStudentPeriodAttendanceBatch` verifies membership in `teaching_group_members`, blocking unrelated students from being marked absent for an elective subject (`409 NOT_IN_TEACHING_GROUP`).
- **Daily vs Period Reconciliation**: `reconcileDailyAndPeriodAttendance` (`reconcileStudentDailyAndPeriod`) flags contradictions (e.g., daily `ABSENT` alongside period `PRESENT`, or daily `PRESENT` alongside all-period `ABSENT`) by setting `is_discrepancy_flagged = true` and recording `discrepancy_notes` without double-counting percentages or overwriting submitted evidence.
