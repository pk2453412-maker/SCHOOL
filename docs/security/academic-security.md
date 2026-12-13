# Academic & Timetable Security Architecture

1. **Multi-Tenant & Branch Isolation**: All 32 academic PostgreSQL tables enforce composite FKs `(id, school_id)` and `ENABLE`/`FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`. Every server service calls `runAcademicsTransaction` + `assertAcademicBranchAuthorized`.
2. **RBAC Independence**: Class teacher designations (`class_teacher_assignments`) never alter RBAC roles (`school_role_assignments`). `BRANCH_ADMIN` holds strictly branch-scoped academic permissions; `ACADEMIC_COORDINATOR`, `TEACHER`, and `CLASS_TEACHER` operate within explicit permission & assignment boundaries.
3. **Academic Session Locks**: `requireUnlockedAcademicSessionInTx` blocks (`409 SESSION_LOCKED`) all mutations to classes, sections, curriculums, allocations, and timetables inside locked/archived sessions.
4. **Private Storage & PII Hygiene**: Timetable archival PDFs and bulk import spreadsheets use private VPS paths (`AcademicPrivateBucket`) validated against path traversal and executable headers; notifications, BullMQ jobs, and audit logs omit PII and banned metadata keys.
5. **Spreadsheet Formula Hardening**: Every CSV/XLSX import and export delegates to `@arclivo/students/imports` & `sanitizeSpreadsheetCell` to prevent CSV/Excel injection.
