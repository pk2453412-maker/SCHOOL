# 03 — Teacher Navigation Mapping

Implemented in `apps/web/src/features/teacher-portal/teacher-portal-config.ts`.

## Removed from Teacher-Only Workspace
- Manage Academic Sessions / Create / Activate / Lock Academic Session
- School Setup Progress / School Configuration / Branding / Domain / Subscription / Billing
- Platform Administration / Organization Administration / Role Management
- Business Services grouping
- Administrative quick actions and search results

Multi-role accounts (e.g., `TEACHER` + `SCHOOL_ADMIN` or `TEACHER` + `PRINCIPAL`) keep the full `SchoolPortalLayout` and role switcher.

## Reconciled Dedicated Sidebar Structure

| Group | Item | Web Route | Mobile Equivalent |
| --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/teacher` | `/(teacher)/index` |
| Workspace | My Classes | `/portal/teacher/classes` | `/(teacher)/classes` |
| Workspace | My Timetable | `/portal/teacher/schedule` | `/(teacher)/schedule` |
| Workspace | Student Attendance | `/portal/teacher/attendance` | `/(teacher)/attendance` |
| Workspace | My Students | `/portal/teacher/students` | `/(teacher)/students` |
| Workspace | My Tasks | `/portal/teacher/tasks` | `/(teacher)/tasks` |
| Workspace | Calendar | `/portal/calendar` | Shared calendar |
| Teaching & Learning | Homework & Review | `/portal/teacher/homework` | `/(teacher)/homework` + `submission-review` |
| Teaching & Learning | Lesson Plans | `/portal/teacher/lesson-plans` | `/(teacher)/lesson-plans` |
| Teaching & Learning | Subjects & Syllabus | `/portal/lms/syllabus` | `/(teacher)/syllabus` |
| Teaching & Learning | Study Materials | `/portal/lms/materials` | `/(teacher)/materials` |
| Teaching & Learning | Quizzes & Tests | `/portal/lms/quizzes` | `/(teacher)/quizzes` |
| Assessments | Examinations | `/portal/teacher/examinations` | `/(teacher)/examinations` |
| Assessments | Marks Entry | `/portal/teacher/marks` | `/(teacher)/marks` |
| Assessments | Student Performance | `/portal/teacher/analytics` | `/(teacher)/analytics` |
| Communication | Class Teacher | `/portal/teacher/class-teacher` | `/(teacher)/class-teacher` |
| Communication | Messages | `/portal/teacher/messages` | `/(teacher)/messages` |
| Communication | Announcements | `/portal/teacher/announcements` | `/(teacher)/announcements` |
| Communication | Parent Meetings | `/portal/teacher/meetings` | `/(teacher)/meetings` |
| Communication | Notifications | `/portal/account/notifications` | `/(shared)/notifications` |
| Employee Services | Employee Hub | `/portal/employee` | `/(employee)` |
| Employee Services | My Attendance | `/portal/employee/attendance` | `/(employee)/attendance` |
| Employee Services | Leave Requests | `/portal/employee/leave` | `/(employee)/leave` |
| Employee Services | Payslips | `/portal/employee/payslips` | `/(employee)/payslips` |
| Employee Services | HR Documents | `/portal/employee/documents` | `/(employee)/documents` |
| Employee Services | My Assets | `/portal/employee/assets` | `/(employee)/assets` |
| Personal | My Profile | `/portal/employee/profile` | `/(shared)/settings` |
| Personal | Settings | `/portal/account/preferences` | `/(shared)/settings` |
| Personal | Help & Support | `/portal/support` | `/(shared)/requests` |

## Mobile Web Bottom Navigation (`< lg` viewports)
Matches the 5-tab Teacher Mobile App exactly:
1. Home (`/portal/teacher`)
2. Classes (`/portal/teacher/classes`)
3. Attendance (`/portal/teacher/attendance`)
4. Tasks (`/portal/teacher/tasks`)
5. More (opens full slide-over navigation drawer)
