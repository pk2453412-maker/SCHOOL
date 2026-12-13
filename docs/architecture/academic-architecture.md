# Academic Architecture (`@arclivo/academics` + Multi-Tenant Control Center)

Arclivo School Cloud maintains one centralized, multi-tenant Academic & Timetable Engine shared across all schools and branches.

## Boundaries & Reuse
- Reuses `School`, `Branch`, `AcademicSession` (Phase 07), `Student` & `StudentEnrollment` (Phase 17), `Employee` & `TeacherProfile` (Phase 18), `FileAsset` private VPS storage, `SchoolMembership`/RBAC (`@arclivo/permissions`), and `AuditLog`.
- Separates permanent grade levels (`grade_levels`) and reusable subjects (`subjects`) from session-specific instances (`academic_classes`, `class_sections`, `curriculums`, `timetables`).
- Preserves historical academic records via `ON DELETE RESTRICT` foreign keys and `archived_at` soft archival.
- All 32 academic PostgreSQL tables enforce `ENABLE`/`FORCE ROW LEVEL SECURITY` scoped by `app.current_school_id`.
