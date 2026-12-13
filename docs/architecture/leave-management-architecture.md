# Leave Management Architecture

- **Package & Service**: `@arclivo/leave` provides integer-hundredths balance equations, holiday-aware calendar breakdown, cycle accrual proration, and separation-of-duties approval transitions, consumed by `apps/web/src/server/attendance/leave.service.ts`.
- **Supported Entities**: `leave_types` (including default templates `CL`, `SL`, `EL`, `LWP`, `CO`, `EMG`, `MAT`, `PAT`), effective-dated `leave_policies`, `leave_balances`, append-only `leave_balance_transactions`, `leave_applications` (supporting both `EMPLOYEE` and `STUDENT` audiences cleanly), and ordered `leave_approval_steps`.
- **Working-Day Exclusion**: `calculateLeaveDaysBreakdown` excludes configured weekly-off weekdays and `AcademicHoliday` ranges unless policy enables `countNonWorkingDays`.
- **Phase 19 Timetable Integration**: Approving an employee leave scans published `timetable_entries` for the teacher across the approved leave dates and surfaces affected slots (`substituteRequirements`) to notify academic coordinators without creating fake substitutes.
