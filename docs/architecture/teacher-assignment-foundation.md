# Phase 19 Teacher Assignment Integration Contract

Phase 18 provides the `teacher_class_assignments` persistence contract for forward compatibility with Phase 19 Academics & Timetable scheduling:

- Allowed `assignment_type` values: `SUBJECT_TEACHER`, `CLASS_TEACHER`, `SUBSTITUTE`, `ACADEMIC_COORDINATOR`, `DEPARTMENT_HEAD`.
- Default status is `PENDING_ASSIGNMENT` until Phase 19 activates canonical class/section/subject/period allocation and conflict detection.
- Employee profile and portal views clearly present Phase 20 Attendance/Leave and Phase 21 Payroll tabs as `UNAVAILABLE` without synthetic numbers.
