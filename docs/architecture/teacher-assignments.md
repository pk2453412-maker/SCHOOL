# Teacher Assignments & Workload

- **Teacher Subject Qualifications (`teacher_subject_qualifications`)**: Tracks qualified subjects, eligible grades, practical qualification flags, `preferred_max_weekly_periods`, `contractual_max_weekly_periods`, `max_daily_periods`, `max_consecutive_periods`, and `min_branch_travel_minutes`.
- **Effective-Dated Assignments (`teacher_academic_assignments`)**: Maps active `employees` to classes, sections, or cross-section `teaching_groups` with required weekly periods and consecutive period blocks.
- **Class Teachers (`class_teacher_assignments`)**: Records primary/assistant section homeroom leadership with effective dates and approval attribution; **never escalates RBAC permissions**.
- **Scheduled Workload Engine (`calculateTeacherWorkloads`)**: Aggregates scheduled weekly/daily/consecutive periods and free periods across published schedules without fabricating live attendance or payroll metrics.
