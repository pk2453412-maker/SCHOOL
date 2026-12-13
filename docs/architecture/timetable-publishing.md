# Timetable Approval & Publication Workflow

`publishTimetableVersion` enforces serialized transactional safety inside PostgreSQL:

1. Acquires row-level `SELECT ... FOR UPDATE OF t` on the target `timetables` row and checks branch access + unlocked academic session.
2. Re-runs `validateTimetableVersion` across the candidate version and blocks publication (`422 HARD_CONFLICTS_EXIST`) if any hard conflict remains.
3. Checks `timetable_publications` for other active overlapping branch/session publications (`409 CONCURRENT_PUBLICATION_CONFLICT`).
4. Renders an immutable landscape PDF via `@arclivo/academics/documents` (`pdfkit`), computes its SHA-256 snapshot hash, archives it privately under `storage/private/schools/{schoolId}/academics/timetables/{fileId}`, marks the version `is_immutable = true` (`PUBLISHED`), and emits non-PII `buildAcademicNotificationSeeds` & audit events.
