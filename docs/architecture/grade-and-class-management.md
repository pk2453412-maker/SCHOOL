# Grade, Class & Section Management

- **Grade Levels (`grade_levels`)**: Permanent configurable school grade stages (`PRE_PRIMARY`, `PRIMARY`, `MIDDLE`, `SECONDARY`, `SENIOR_SECONDARY`, `CUSTOM`) with progression pointers (`next_grade_level_id`).
- **Academic Streams (`academic_streams`)**: Board-agnostic streams (e.g., Science, Commerce, Humanities) bound to eligible grade codes.
- **Academic Classes (`academic_classes`)**: Bound cleanly to `(school_id, branch_id, academic_session_id, grade_level_id)` enforcing unique codes per branch+session.
- **Class Sections (`class_sections`)**: Section definitions (`A`, `B`, etc.) holding `max_capacity`, `homeroom_classroom_id`, optional shift, and class-teacher references.
- **Session Copy (`copyAcademicSessionConfiguration`)**: Copies structural definitions (classes, sections, curriculums, shifts, period templates) to future sessions without copying enrollments, attendance, marks, or financial transactions.
