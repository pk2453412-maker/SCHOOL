# Existing Student Portal Audit

## Root Causes Discovered

1. **Shared Administrative Dashboard on `/portal` and `/portal/dashboard`**:
   - `apps/web/src/app/(auth)/login/page.tsx` redirects every authenticated school user to `/portal`.
   - For the `STUDENT` role (`packages/permissions/src/registry/role-registry.ts`), `/portal/dashboard` rendered `SchoolPortalLayout` + `SchoolDashboardWorkspace` using the preset in `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` (lines 301–308).
   - That preset was labeled **"Student Portal Preview"** with description *"School calendar and planned student self-service overview (full student portal in Phase 28)."* and displayed `school.profile_overview` (school profile completion percentage) and `calendar.upcoming_events`.

2. **Administrative Sidebar Leakage via `erp-module-registry.ts`**:
   - `workspace.setup` ("Setup progress", `/portal/setup`) required only `["school.view"]`, which the `STUDENT` role possesses.
   - `settings.school` ("School profile", `/portal/settings/school`) and `settings.branding` ("Branding", `/portal/settings/branding`) used `requiredPermissions: ["school.view", "settings.view"]` with `permissionMode: "ANY"`, granting students visibility via `school.view`.
   - `settings.preferences` ("Account & workspace") and `settings.security` ("Security") used `requiredPermissions: []`.

3. **Disconnected Existing Student Implementation**:
   - A genuine PostgreSQL-backed student portal service already existed at `apps/web/src/server/workspace/student-portal.service.ts` (2,352 lines) covering profile, weekly timetable, academics workspace, attendance workspace, examinations, results & report cards, ID cards & certificates, conditional fees, library reserve/renew, and notices/events.
   - Existing routes under `apps/web/src/app/(self-service)/portal/student/` used a basic top-nav `SelfServicePortalShell` rather than a dedicated Student Learning Workspace sidebar and shell.

## Verified `STUDENT` Role Permissions

From `packages/permissions/src/registry/role-registry.ts`:
- School/Branch scope: `school.dashboard.view`, `school.calendar.view`, `school.notifications.view`, `school.notifications.manage_preferences`, `school.search.use`, `school.view`
- Own scope: `students.view`, `attendance.view`, `homework.view`, `timetable.view`, `study_materials.view`, `school.lms.view`, `school.lms.assignments.submit`, `school.lms.quizzes.attempt`, `school.lms.discussions.participate`, `school.lms.progress.view`, `school.exams.view`, `results.view`, `report_cards.view`, `notifications.view`, `school.communication.preferences.manage`

No administrative or fee permissions are granted by default.

## Feature Inventory (Before Phase 1)

| Area | Status Before Phase 1 | Backend Service |
| --- | --- | --- |
| Student Home / Dashboard | Admin "Preview" on `/portal`; basic cards on `/portal/student` | `getOwnStudentExtendedProfile`, timetable/attendance/homework/results/exams/notices APIs |
| Timetable | Basic day picker card | `getOwnStudentWeeklyTimetable` |
| My Subjects | Missing web page (API existed) | `getOwnStudentAcademicsWorkspace` |
| Homework & Assignments | Basic card list | `listOwnStudentAssignments` + submit API |
| Learning Resources | Basic course/lesson list | `getOwnStudentAcademicsWorkspace` + LMS APIs |
| Examinations | Missing web page (API existed) | `getOwnStudentExaminationsWorkspace` |
| Online Quizzes | Functional basic page | LMS quiz APIs |
| Results & Report Cards | Basic list card | `getOwnStudentResultsWorkspace` |
| Attendance | Basic counts list | `getOwnStudentAttendanceWorkspace` |
| Calendar | Admin portal route only | Student events, exams, homework due dates |
| Notifications | Shared account inbox under admin-style chrome | `listSchoolNotifications` |
| Fees & Receipts | Policy-gated API only | `getOwnStudentFeesIfPermitted` |
| Library / Transport / Hostel | Mobile campus API only | `getStudentLibraryAndTransportOverview` |
| My Documents & ID Card | Basic doc list (ID card API existed) | `documents`, `report-cards`, `getOwnStudentIdCardAndCertificates` |
| My Requests | Functional `ServiceRequestsPanel` | `/api/v1/school/self-service/requests` |
| My Profile | Basic DL card | `getOwnStudentExtendedProfile` |
| Settings | Scattered across `/portal/account/preferences` & `/security` | Theme, locale, notification prefs, 2FA/sessions |
| Help & Support | Global `/help` only | Student-facing help & support requests |
