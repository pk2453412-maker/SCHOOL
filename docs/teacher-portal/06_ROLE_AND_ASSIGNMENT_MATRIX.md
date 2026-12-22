# 06 — Role and Assignment Matrix

## `isTeacherOnlyActor(roleKeys)` (`teacher-portal-config.ts`)

**Captures**:
- `TEACHER`
- `CLASS_TEACHER`
- `SUBJECT_TEACHER`
- Any combination containing only teacher roles (case-insensitive)

**Excludes (preserves full `SchoolPortalLayout` + role switcher)**:
- `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, `PRINCIPAL`, `VICE_PRINCIPAL`
- `ADMISSION_MANAGER`, `WEBSITE_MANAGER`, `ACADEMIC_COORDINATOR`, `EXAMINATION_CONTROLLER`
- `ACCOUNTANT`, `HR_MANAGER`, `LIBRARIAN`, `TRANSPORT_MANAGER`, `HOSTEL_WARDEN`
- `INVENTORY_MANAGER`, `PROCUREMENT_MANAGER`, `ASSET_MANAGER`, `RECEPTIONIST`
- `STUDENT`, `PARENT`

## Page-Level Access Guard
Every route under `apps/web/src/app/(portal)/portal/teacher/**/page.tsx` validates:
1. `workspace.status === "READY"`
2. `workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))`

Otherwise renders `<AccessDeniedState />`. Multi-role accounts who also hold teacher responsibilities retain direct access to `/portal/teacher/*` without losing their admin navigation.

## Class Teacher vs Subject Teacher Behavior
- **Subject Teacher**: Sees Dashboard, My Classes, My Timetable, Student Attendance, My Students, My Tasks, Homework & Review, Lesson Plans, Syllabus, Study Materials, Quizzes, Examinations, Marks Entry, Student Performance, Messages, Announcements, PTM Meetings, Employee Services.
- **Class Teacher** (`data.isClassTeacher === true` from authoritative backend): Additionally sees the **Class Teacher Workspace** spotlight card on the Dashboard, homeroom sections, student leave requests, and report-card remark drafts inside `/portal/teacher/class-teacher`.
- **Missing Assignments**: Displays guided empty states (`No classes assigned yet`, `No homeroom section assigned`) without redirecting to an admin dashboard or fabricating counts.
