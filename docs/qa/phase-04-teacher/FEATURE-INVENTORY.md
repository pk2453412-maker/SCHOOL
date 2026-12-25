# Teacher Portal feature inventory

Generated from checked-in Teacher route files, navigation configuration, permission templates, mobile routes and automated test paths. Counts describe source structure. They do not prove authenticated UI or PostgreSQL workflow behavior.

- **TEACHER** (Teacher): 89 permission grants, 89 distinct permission keys; 61 ERP navigation modules eligible with all registered feature flags enabled; 92 excluded by the registry permission/role rules.
- **CLASS_TEACHER** (Class Teacher): 46 permission grants, 46 distinct permission keys; 52 ERP navigation modules eligible with all registered feature flags enabled; 101 excluded by the registry permission/role rules.
- **Website Teacher pages:** 18 dedicated page files under `apps/web/src/app/(portal)/portal/teacher`.
- **Shared portal page files:** 356; they include other school roles and are not counted as Teacher-only.
- **Teacher navigation entries:** 29 across 6 groups.
- **Android Teacher screens:** 27 dedicated route screen files plus the Teacher layout.
- **Shared school API route files:** 636 under `apps/web/src/app/api/v1/school`; this count is a shared API surface, not a Teacher-only endpoint count. Teacher clients call the existing school APIs through role and assignment scoped services.
- **PWA:** uses the website portal routes, web manifest and service worker; it does not have an independent Teacher route tree. Runtime installation and offline behavior require a supported browser session and are not inferred from source presence.
- **Role naming:** `SUBJECT_TEACHER` is accepted as a portal compatibility alias in web actor detection. No separate SUBJECT_TEACHER permission template was found; actual subject/section scope comes from active teacher assignment records.

## Teacher navigation and website routes

| Group | Entry | Route | Class Teacher-only marker |
| --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/teacher` | No |
| Workspace | My Classes | `/portal/teacher/classes` | No |
| Workspace | My Timetable | `/portal/teacher/schedule` | No |
| Workspace | Student Attendance | `/portal/teacher/attendance` | No |
| Workspace | My Students | `/portal/teacher/students` | No |
| Workspace | My Tasks | `/portal/teacher/tasks` | No |
| Workspace | Calendar | `/portal/calendar` | No |
| Teaching & Learning | Homework & Review | `/portal/teacher/homework` | No |
| Teaching & Learning | Lesson Plans | `/portal/teacher/lesson-plans` | No |
| Teaching & Learning | Subjects & Syllabus | `/portal/lms/syllabus` | No |
| Teaching & Learning | Study Materials | `/portal/lms/materials` | No |
| Teaching & Learning | Quizzes & Tests | `/portal/lms/quizzes` | No |
| Assessments | Examinations | `/portal/teacher/examinations` | No |
| Assessments | Marks Entry | `/portal/teacher/marks` | No |
| Assessments | Student Performance | `/portal/teacher/analytics` | No |
| Communication | Class Teacher | `/portal/teacher/class-teacher` | No |
| Communication | Messages | `/portal/teacher/messages` | No |
| Communication | Announcements | `/portal/teacher/announcements` | No |
| Communication | Parent Meetings | `/portal/teacher/meetings` | No |
| Communication | Notifications | `/portal/account/notifications` | No |
| Employee Services | Employee Hub | `/portal/employee` | No |
| Employee Services | My Attendance | `/portal/employee/attendance` | No |
| Employee Services | Leave Requests | `/portal/employee/leave` | No |
| Employee Services | Payslips | `/portal/employee/payslips` | No |
| Employee Services | HR Documents | `/portal/employee/documents` | No |
| Employee Services | My Assets | `/portal/employee/assets` | No |
| Personal | My Profile | `/portal/employee/profile` | No |
| Personal | Settings | `/portal/account/preferences` | No |
| Personal | Help & Support | `/portal/support` | No |

## Dedicated Teacher page files

- `/portal/teacher/analytics` — `apps/web/src/app/(portal)/portal/teacher/analytics/page.tsx`
- `/portal/teacher/announcements` — `apps/web/src/app/(portal)/portal/teacher/announcements/page.tsx`
- `/portal/teacher/attendance` — `apps/web/src/app/(portal)/portal/teacher/attendance/page.tsx`
- `/portal/teacher/class-teacher` — `apps/web/src/app/(portal)/portal/teacher/class-teacher/page.tsx`
- `/portal/teacher/classes/[id]` — `apps/web/src/app/(portal)/portal/teacher/classes/[id]/page.tsx`
- `/portal/teacher/classes` — `apps/web/src/app/(portal)/portal/teacher/classes/page.tsx`
- `/portal/teacher/examinations` — `apps/web/src/app/(portal)/portal/teacher/examinations/page.tsx`
- `/portal/teacher/homework` — `apps/web/src/app/(portal)/portal/teacher/homework/page.tsx`
- `/portal/teacher/lesson-plans` — `apps/web/src/app/(portal)/portal/teacher/lesson-plans/page.tsx`
- `/portal/teacher/marks` — `apps/web/src/app/(portal)/portal/teacher/marks/page.tsx`
- `/portal/teacher/meetings` — `apps/web/src/app/(portal)/portal/teacher/meetings/page.tsx`
- `/portal/teacher/messages` — `apps/web/src/app/(portal)/portal/teacher/messages/page.tsx`
- `/portal/teacher/page.tsx` — `apps/web/src/app/(portal)/portal/teacher/page.tsx`
- `/portal/teacher/schedule` — `apps/web/src/app/(portal)/portal/teacher/schedule/page.tsx`
- `/portal/teacher/search` — `apps/web/src/app/(portal)/portal/teacher/search/page.tsx`
- `/portal/teacher/students/[id]` — `apps/web/src/app/(portal)/portal/teacher/students/[id]/page.tsx`
- `/portal/teacher/students` — `apps/web/src/app/(portal)/portal/teacher/students/page.tsx`
- `/portal/teacher/tasks` — `apps/web/src/app/(portal)/portal/teacher/tasks/page.tsx`

## Android Teacher route screens

- `apps/mobile/app/(teacher)/analytics.tsx`
- `apps/mobile/app/(teacher)/announcements.tsx`
- `apps/mobile/app/(teacher)/attendance-history.tsx`
- `apps/mobile/app/(teacher)/attendance.tsx`
- `apps/mobile/app/(teacher)/class-teacher.tsx`
- `apps/mobile/app/(teacher)/classes.tsx`
- `apps/mobile/app/(teacher)/classes/[id].tsx`
- `apps/mobile/app/(teacher)/conversations/[id].tsx`
- `apps/mobile/app/(teacher)/examinations.tsx`
- `apps/mobile/app/(teacher)/homework-create.tsx`
- `apps/mobile/app/(teacher)/homework.tsx`
- `apps/mobile/app/(teacher)/homework/[id].tsx`
- `apps/mobile/app/(teacher)/index.tsx`
- `apps/mobile/app/(teacher)/lesson-plans.tsx`
- `apps/mobile/app/(teacher)/marks.tsx`
- `apps/mobile/app/(teacher)/materials.tsx`
- `apps/mobile/app/(teacher)/meetings.tsx`
- `apps/mobile/app/(teacher)/messages.tsx`
- `apps/mobile/app/(teacher)/more.tsx`
- `apps/mobile/app/(teacher)/quizzes.tsx`
- `apps/mobile/app/(teacher)/schedule.tsx`
- `apps/mobile/app/(teacher)/search.tsx`
- `apps/mobile/app/(teacher)/students.tsx`
- `apps/mobile/app/(teacher)/students/[id].tsx`
- `apps/mobile/app/(teacher)/submission-review.tsx`
- `apps/mobile/app/(teacher)/syllabus.tsx`
- `apps/mobile/app/(teacher)/tasks.tsx`
- Layout: `apps/mobile/app/(teacher)/_layout.tsx` (5-tab Teacher shell).

## Existing regression tests

- `apps/web/src/features/teacher-portal/TeacherPortalV1.test.ts`
- `apps/web/src/features/self-service/TeacherWorkspaceNavigation.test.ts`
- `apps/web/src/features/self-service/TeacherHomeworkPanel.test.tsx`
- `apps/web/src/features/self-service/TeacherMarksPanel.test.tsx`
- `apps/web/src/features/self-service/TeacherLessonPlansPanel.test.tsx`
- `apps/web/src/features/self-service/TeacherClassroomsPanel.test.tsx`
- `apps/mobile/src/features/academics/attendance-submission.test.ts`
- `apps/mobile/src/features/academics/marks-validation.test.ts`
- `apps/mobile/tests/mobile-teacher-workflows.test.tsx`
- `tests/phase20/student-attendance-and-percentage.test.ts`
- `tests/phase22/marks-grading-calculations.test.ts`
- `tests/qa/teacher-dashboard-metrics.test.ts`

## Backend and database boundaries

- The Teacher dashboard aggregates assignments, timetable entries, substitutions, school holidays, attendance drafts, marks submissions and examinations through the server Prisma client.
- Attendance, homework, marks, leave, communications, reports and downloads share existing services and routes. A focused route count cannot establish which mutations work end to end.
- Cross-portal synchronization and persistence require an isolated PostgreSQL environment and authenticated test identities. No production records are used by this audit.
