# LMS Application Security & Tenant Isolation

Every `lms_*` table enforces composite `[id, school_id]` foreign keys, `ON DELETE RESTRICT`, PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` bound to `app.current_school_id`, and database triggers (`prevent_lms_historical_delete`) blocking hard deletion of submissions, grades, quiz attempts, answers, results, and moderation logs.

## Access & XSS Protections

- Teachers are checked against `TeacherAcademicAssignment`; students require `StudentAccountLink` (`OWN`); guardians are restricted to read-only access when `StudentGuardianRelationship.canAccessAcademics = true` (`LINKED`).
- Rich lesson blocks, assignment instructions, and discussion messages sanitize dangerous HTML/script payloads server-side.
- Student and verified guardian course/lesson lists are restricted to active course enrollments in the server-selected academic session. Guardian requests must select one child, and the server verifies that child against the active academic guardian scope. Lesson reads expose only the approved revision referenced by `publishedRevisionId`; malformed published blocks fail the request rather than exposing unvalidated JSON.
- Published material listing and private range streaming are restricted to the active enrollment's branch, subject, and classroom. A material ID alone is not sufficient authorization to retrieve a file.
- Homework publishing requires a distinct publish permission from creation; grade feedback publication also requires its dedicated permission. Teacher review and grading revalidate the assigned class, section, subject, session, and branch server-side.
- `/dev/lms` returns `notFound()` in production builds.
