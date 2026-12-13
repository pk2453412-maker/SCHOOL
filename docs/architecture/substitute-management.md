# Date-Specific Overrides & Substitute Teachers

- **Immutability Preservation (`timetable_overrides`)**: Single-day schedule changes (cancelled class, rescheduled room/time, extra class, or substitute assignment) attach to `override_date` without mutating the immutable base `timetable_entries` rows.
- **Eligible Substitute Recommendation (`recommendSubstituteTeachers`)**:
  - Verifies active employee status, zero wall-clock overlap across same-weekday sessions, compliance with `TEACHER_UNAVAILABLE` hard windows, cross-branch travel buffers, and remaining daily/weekly caps.
  - Ranks candidates by subject qualification, grade eligibility, and spare period headroom; UI & server APIs strictly reject (`422 SUBSTITUTE_TEACHER_UNAVAILABLE`) attempts to assign unavailable teachers.
- Does not infer daily leave before Phase 20 Attendance/Leave integration.
