# Digital Classroom Architecture

Digital classrooms (`lms_digital_classrooms`) automatically link Phase 19 `AcademicClass`, `ClassSection`, `TeachingGroup` (including shared elective rosters across sections), and `Subject` definitions inside an active `AcademicSession`.

## Access Derivation
- **Teachers**: Access is validated against active `TeacherAcademicAssignment` rows for the classroom's session, class/section, and subject (`assertTeacherAssignedToLmsScope`).
- **Students**: Access derives from active `StudentEnrollment` + `StudentSubjectEnrollment` (`SELF_STUDENT`).
- **Guardians**: Read-only visibility requires active `StudentGuardianRelationship` with `canAccessAcademics = true` (`LINKED_GUARDIAN`).
