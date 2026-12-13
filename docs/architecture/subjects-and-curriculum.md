# Subjects & Curriculum Management

- **Subjects (`subjects`)**: Single school-wide master catalog supporting categories (`CORE`, `ELECTIVE`, `OPTIONAL`, `PRACTICAL`, `LANGUAGE`, `CO_CURRICULAR`, `ACTIVITY`), theory/practical flags, display colors, and `required_room_type`.
- **Subject Groups (`subject_groups`)**: Server-enforced selection constraints (`min_selections`, `max_selections`, `incompatible_pairs`) preventing invalid elective combinations regardless of browser tampering.
- **Session Curriculums (`curriculums`, `curriculum_subjects`)**: Maps theory & practical weekly periods, consecutive double-period lab counts, max periods per day, and split-section eligibility per session, grade, branch, and stream.
- **Student Subject Enrollments (`student_subject_enrollments`, `teaching_groups`)**: Allocates students to compulsory and elective subjects while linking cross-section elective cohorts into explicit `teaching_groups` for accurate conflict detection.
