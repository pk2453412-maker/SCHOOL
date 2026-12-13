# Employee Working Hours & Overnight Shift Engine

- **Configurable Work Shifts**: `employee_work_shifts` models shift codes, start/end wall-clock minutes, explicit `is_overnight` flags, unpaid break deductions, grace period minutes, and `working_weekdays` schedules.
- **Midnight Wraparound Calculation**: `calculateEmployeeShiftSummary` anchors UTC date bounds across midnight when `isOvernight || endMinute <= startMinute` (`endUtcMs += 86_400_000`) so night shifts (e.g., `20:00–08:00`) compute net worked minutes across consecutive dates cleanly.
- **Effective-Dated Assignments**: `employee_shift_assignments` guards against overlapping active assignments of the same kind (`409 SHIFT_ASSIGNMENT_OVERLAP`) while preserving historical schedule timelines for accurate retrospective recalculation.
