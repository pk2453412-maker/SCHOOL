# Section Allocation Workflow

`bulkAllocateStudentSections` executes inside a single PostgreSQL tenant transaction locked by row-level `SELECT ... FOR UPDATE` on target `class_sections`:

1. Verifies caller permission (`academics.allocate_students`), authorized branch scope, and unlocked academic session (`requireUnlockedAcademicSessionInTx`).
2. Computes active enrollment counts per section and blocks any request exceeding `max_capacity` (`SECTION_CAPACITY_EXCEEDED`).
3. Supports both `MANUAL` placement and `AUTO_BALANCED_CAPACITY` fair round-robin balance (strictly excluding sensitive attributes such as religion, caste, or medical history).
4. Supports optional dry-run `previewOnly` plans before updating `StudentEnrollment` and recording `StudentEnrollmentHistory`.
