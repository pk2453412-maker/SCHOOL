# 02 — Existing Web Portal Audit (Teacher)

## Root Cause of Generic Admin Experience

Prior to Phase 1, both `apps/web/src/app/(portal)/layout.tsx` and `apps/web/src/app/(portal)/portal/page.tsx` only swapped into dedicated role shells for:
- `isStudentOnlyActor` → `StudentPortalRouteAdapter` / `/portal/student`
- `isParentOnlyActor` → `ParentPortalRouteAdapter` / `/portal/parent`
- `isLibrarianOnlyActor` → `LibrarianPortalRouteAdapter` / `/portal/library`

There was **no `isTeacherOnlyActor`** guard anywhere in `(portal)/layout.tsx`, `(portal)/portal/page.tsx`, `(self-service)/layout.tsx`, or `SelfServiceRouteShell.tsx`.

As a result, teacher-only accounts (`TEACHER`, `CLASS_TEACHER`, `SUBJECT_TEACHER`) fell through into the generic `SchoolPortalLayout` and `SchoolDashboardWorkspace`, exposing administrative navigation (academic session management, school setup/configuration, business services, etc.) while hiding everyday teaching tools.

## Existing Reusable Backend APIs & Components Verified

### Backend APIs (already live — zero new duplicate DB or backend created)
- `GET /api/v1/mobile/dashboards/teacher` (`getMobileTeacherDashboard`)
- `/api/v1/school/self-service/teacher/*` (16 endpoints):
  - `analytics`, `announcements`, `attendance/history`, `class-teacher`, `classes`, `lesson-plans` (+ `[id]/review`), `marks/examinations`, `marks/[examinationId]` (+ `/bulk`), `meetings`, `messages` (+ `[conversationId]`), `schedule`, `students` (+ `[id]`), `tasks`.
- `/api/v1/school/lms/*` (33 endpoints): assignments, classrooms, courses, discussions, homework, lesson-plans, lessons, materials, question-bank, quizzes, rubrics, submissions, syllabus, etc.
- `/api/v1/school/attendance/students/*` (`route.ts`, `bulk`, `submit`, `[studentId]/calendar`).
- `/api/v1/school/self-service/employee/*` (`assets`, `attendance`, `documents`, `leave`, `payslips`, `profile`, `tasks`).

### Existing Reusable Web UI Panels (`apps/web/src/features/self-service/`)
- `TeacherClassroomsPanel.tsx` — assigned classrooms + student attendance register
- `TeacherHomeworkPanel.tsx` — homework draft creation + submission review
- `TeacherLessonPlansPanel.tsx` — lesson planning drafts tied to teaching assignments
- `TeacherMarksPanel.tsx` — examination marks workspace + bulk saving
- `TeacherMeetingInbox.tsx` — PTM requests, confirmation, notes, completion

### Existing Verified Web Routes Reused Directly
- `/portal/calendar`
- `/portal/lms/syllabus`, `/portal/lms/materials`, `/portal/lms/quizzes`, `/portal/lms/submissions`, `/portal/lms/assignments`
- `/portal/employee`, `/portal/employee/attendance`, `/portal/employee/leave`, `/portal/employee/payslips`, `/portal/employee/documents`, `/portal/employee/assets`, `/portal/employee/profile`
- `/portal/account/notifications`, `/portal/account/preferences`, `/portal/account/preferences/notifications`, `/portal/account/security`, `/portal/account/requests`
- `/portal/support`

### Dead Link Caught During Audit
- `/portal/account/profile` does **not** exist in the repository (`(self-service)/portal/account/` only has `notifications`, `preferences`, `requests`, `security`). The real profile page is **`/portal/employee/profile`**.
