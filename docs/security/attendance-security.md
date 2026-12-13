# Attendance & Leave Authorization Security

- **Server-Side Verification**: Every service enforces `runAttendanceTransaction` with `getVerifiedSchoolActor()`, `resolveSchoolWorkspaceContext()`, school active check, PostgreSQL RLS (`app.current_school_id`), and `authorizeSchoolPermissionInTransaction`.
- **Branch Isolation**: `BRANCH_ADMIN` receives strictly `...branch`-scoped attendance and leave grants (no school-wide overrides); queries to unauthorized campuses fail with `403`.
- **Teacher & Student/Parent Scoping**: Scoped teachers without administrative override can mark attendance only for their assigned classes/sections or published `timetable_entries` (`403 TEACHER_CLASS_FORBIDDEN`). Parents retain scoped `leave.apply` / read views limited to verified guardian links.
- **Period Lock Integrity**: Direct punches or batch mutations inside finalized/locked months fail with `409 PERIOD_LOCKED`, requiring explicit `attendance.reopen` + detailed audit reason.

# Teacher self-service attendance

Teacher roster reads and daily attendance writes require the active employee account link for the authenticated school membership. Scoped access also verifies the requested branch, academic session, class, section, and active teacher assignment; client-supplied IDs are selectors only. Broadly authorized attendance administrators continue through the existing attendance permissions. Never treat `NOT_MARKED` as absent; the teacher submission UI requires explicit statuses for eligible students and leaves approved leave and holiday rows unchanged.
