# Student Route Matrix — Phase 4

**Workspace:** `(student)`
**Guard:** `WorkspaceRouteGuard group="STUDENT"`

## Tab Routes (5)

| Route | Screen | Tab Label | Icon |
|-------|--------|-----------|------|
| `/(student)` | StudentHomeScreen | Home | Home |
| `/(student)/learning` | StudentClassesWorkspaceScreen | Classes | BookOpen |
| `/(student)/homework` | StudentTasksScreen | Tasks | CheckSquare |
| `/(student)/results` | StudentResultsAndProgressScreen | Results | BarChart3 |
| `/(student)/profile` | StudentProfileAndServicesScreen | Profile | User |

## Navigable Routes (non-tab, `href: null` in Tabs)

| Route | Screen | Accessed From |
|-------|--------|---------------|
| `/(student)/calendar` | StudentTimetableAndCalendarScreen | Home, Classes, Profile |
| `/(student)/materials` | StudentStudyMaterialsScreen | Home, Classes, Subject Detail |
| `/(student)/subjects/[id]` | StudentSubjectDetailScreen | Home, Classes, Timetable, Search |
| `/(student)/courses/[id]` | StudentCourseDetailScreen | Subject Detail, Classes |
| `/(student)/lessons/[id]` | StudentLessonDetailScreen | Subject Detail, Courses |
| `/(student)/homework/[id]` | StudentHomeworkDetailScreen | Home, Subject Detail, Tasks |
| `/(student)/quizzes` | StudentQuizzesScreen | Home, Classes, Subject Detail |
| `/(student)/quiz/[id]` | StudentQuizRunnerScreen | Quizzes, Subject Detail, Examination Detail |
| `/(student)/attendance` | StudentAttendanceScreen | Home, Results, Profile |
| `/(student)/examinations` | StudentExaminationsScreen | Home, Results, Profile |
| `/(student)/examinations/[id]` | StudentExaminationDetailScreen | Examinations |
| `/(student)/id-card` | StudentIdCardScreen | Home, Profile, Documents |
| `/(student)/certificates` | StudentCertificatesScreen | Home, Results, Profile |
| `/(student)/documents` | StudentDocumentCenterScreen | Home, Profile, Results |
| `/(student)/campus` | StudentCampusServicesScreen | Profile |
| `/(student)/notices` | StudentNoticesScreen | Home, Profile |
| `/(student)/teachers` | StudentTeachersDirectoryScreen | Profile |
| `/(student)/search` | StudentSearchScreen | Home header |
| `/(student)/fees` | StudentFeeOverviewScreen | Profile (policy-gated) |
| `/(student)/more` | Redirect to `/(student)/profile` | — |

## Shared Routes (used from Student)

| Route | Screen | Purpose |
|-------|--------|---------|
| `/(shared)/notifications` | Shared notifications inbox | Notification management |
| `/(shared)/requests` | Shared request center | Profile/attendance/leave/certificate requests |
| `/(shared)/document-viewer` | Secure document viewer | PDF/image/document preview |
| `/(shared)/security` | Security settings | App lock, session management |
| `/(workspace)/select` | Workspace/school switcher | Role/school/branch switching |

## Route Authorization

All `(student)` routes require `STUDENT` role with linked student identity (`workspaces.identities.student.id` non-null).

Fee route `/(student)/fees` additionally requires `fees.view` permission and `fees` feature flag.

Non-student route groups `(admin)`, `(principal)`, `(leadership)`, `(teacher)`, `(employee)`, `(parent)`, `(platform)` are explicitly rejected for STUDENT sessions.

Deep links are validated against allowed hosts and reject credential parameters (token, jwt, password, student_id, marks).