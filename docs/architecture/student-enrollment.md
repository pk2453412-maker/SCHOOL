# Phase 17 Architecture — Academic Enrollment & Phase 19 Foundation Contract

## Separation of Student Identity and Enrollment
- `students` stores permanent student identity and current lifecycle status (`status`, `current_branch_id`).
- `student_enrollments` tracks per-session placement (`school_id`, `student_id`, `branch_id`, `academic_session_id`, `class_name`, `section_name`, `roll_number`, `enrollment_date`, `status`, `completion_date`).

## Database Invariants
- `student_enrollments_one_active_per_session`: partial unique index ensuring one `ACTIVE` or `PENDING_PLACEMENT` row per `(school_id, student_id, academic_session_id)`.
- `student_enrollments_unique_roll`: partial unique index enforcing roll number uniqueness within active placements per class/section/session without renumbering peer students when a classmate withdraws.
- Unlocked session policy: any enrollment creation, update, transfer placement, or promotion verifies target `academic_sessions.is_locked === false` and `status NOT IN ('ARCHIVED', 'COMPLETED')`.
- Every enrollment modification closes any superseded active placement in the target session as `COMPLETED` and appends a row in `student_enrollment_history`.

## Phase 19 Integration Contract
`PHASE19_CLASS_PLACEMENT_CONTRACT` (`packages/students/src/types/index.ts`) documents `student_enrollments` ownership and supports `PENDING_PLACEMENT` until full Class, Section, and Subject management launches in Phase 19.
