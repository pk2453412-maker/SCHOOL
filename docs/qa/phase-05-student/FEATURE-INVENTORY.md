# Student Portal feature inventory

Generated from the Student permission template, navigation config, web/mobile route files, Student self-service/mobile API paths and test source. Source counts do not establish authenticated workflow correctness.

- **Role template:** STUDENT, 21 permission grants and 21 unique permission keys in the registry. The role grants own-record access; it does not grant school-wide fee collection or student administration.
- **Web Student pages:** 20 files under `apps/web/src/app/(self-service)/portal/student`.
- **Student navigation:** 19 entries across 4 groups. Service links are filtered through fee/library/transport/hostel capability flags.
- **Android Student screens:** 26 dedicated route files plus the Student layout. Shared routes (notifications, account requests and support) are not counted as Student-specific files.
- **Student self-service/mobile API routes:** 28 route files under `/api/v1/school/self-service/student` and `/api/v1/mobile/student`.
- **PWA:** Student website pages are the PWA route surface; the role-aware shell and shared manifest/service worker are used rather than a separate PWA Student app tree. Installation/offline/runtime behavior requires browser evidence.
- **Automated test sources found:** 9 listed representative files. See the test table below; test execution status is tracked separately.

## Student navigation feature inventory

| Group | Feature | Website route | Capability gate | Android source evidence |
| --- | --- | --- | --- | --- |
| Workspace | Dashboard | `/portal/student` | Student role/route policy | `apps/mobile/app/(student)/index.tsx` |
| Workspace | Calendar | `/portal/student/calendar` | Student role/route policy | `apps/mobile/app/(student)/calendar.tsx` |
| Workspace | Notifications | `/portal/account/notifications` | Student role/route policy | Shared/native route not identified |
| Academics | Timetable | `/portal/student/timetable` | Student role/route policy | `apps/mobile/app/(student)/calendar.tsx` |
| Academics | My Subjects | `/portal/student/subjects` | Student role/route policy | `apps/mobile/app/(student)/teachers.tsx`, `apps/mobile/app/(student)/subjects/[id].tsx` |
| Academics | Homework & Assignments | `/portal/student/homework` | Student role/route policy | `apps/mobile/app/(student)/homework.tsx`, `apps/mobile/app/(student)/homework/[id].tsx` |
| Academics | Learning Resources | `/portal/student/learning` | Student role/route policy | `apps/mobile/app/(student)/learning.tsx`, `apps/mobile/app/(student)/lessons/[id].tsx`, `apps/mobile/app/(student)/materials.tsx`, `apps/mobile/app/(student)/courses/[id].tsx` |
| Academics | Examinations | `/portal/student/examinations` | Student role/route policy | `apps/mobile/app/(student)/examinations.tsx`, `apps/mobile/app/(student)/examinations/[id].tsx`, `apps/mobile/app/(student)/quizzes.tsx`, `apps/mobile/app/(student)/quiz/[id].tsx` |
| Academics | Results & Report Cards | `/portal/student/results` | Student role/route policy | `apps/mobile/app/(student)/results.tsx` |
| Academics | Attendance | `/portal/student/attendance` | Student role/route policy | `apps/mobile/app/(student)/attendance.tsx` |
| Student Services | Fees & Receipts | `/portal/student/fees` | canViewFees | `apps/mobile/app/(student)/fees.tsx` |
| Student Services | Library | `/portal/student/library` | hasLibrary | `apps/mobile/app/(student)/campus.tsx` |
| Student Services | Transport | `/portal/student/transport` | hasTransport | `apps/mobile/app/(student)/campus.tsx` |
| Student Services | Hostel | `/portal/student/hostel` | hasHostel | `apps/mobile/app/(student)/campus.tsx` |
| Student Services | My Documents | `/portal/student/documents` | Student role/route policy | `apps/mobile/app/(student)/documents.tsx`, `apps/mobile/app/(student)/id-card.tsx`, `apps/mobile/app/(student)/certificates.tsx` |
| Student Services | My Requests | `/portal/account/requests` | Student role/route policy | `apps/mobile/app/(student)/more.tsx` |
| Account | My Profile | `/portal/student/profile` | Student role/route policy | `apps/mobile/app/(student)/profile.tsx` |
| Account | Settings | `/portal/student/settings` | Student role/route policy | `apps/mobile/app/(student)/more.tsx` |
| Account | Help & Support | `/portal/student/help` | Student role/route policy | `apps/mobile/app/(student)/more.tsx` |

## Dedicated Student web route files

- `/portal/student/attendance` — `apps/web/src/app/(self-service)/portal/student/attendance/page.tsx`
- `/portal/student/calendar` — `apps/web/src/app/(self-service)/portal/student/calendar/page.tsx`
- `/portal/student/documents` — `apps/web/src/app/(self-service)/portal/student/documents/page.tsx`
- `/portal/student/examinations` — `apps/web/src/app/(self-service)/portal/student/examinations/page.tsx`
- `/portal/student/fees` — `apps/web/src/app/(self-service)/portal/student/fees/page.tsx`
- `/portal/student/help` — `apps/web/src/app/(self-service)/portal/student/help/page.tsx`
- `/portal/student/homework` — `apps/web/src/app/(self-service)/portal/student/homework/page.tsx`
- `/portal/student/hostel` — `apps/web/src/app/(self-service)/portal/student/hostel/page.tsx`
- `/portal/student/learning/lessons/[lessonId]` — `apps/web/src/app/(self-service)/portal/student/learning/lessons/[lessonId]/page.tsx`
- `/portal/student/learning` — `apps/web/src/app/(self-service)/portal/student/learning/page.tsx`
- `/portal/student/library` — `apps/web/src/app/(self-service)/portal/student/library/page.tsx`
- `/portal/student/page.tsx` — `apps/web/src/app/(self-service)/portal/student/page.tsx`
- `/portal/student/profile` — `apps/web/src/app/(self-service)/portal/student/profile/page.tsx`
- `/portal/student/quizzes` — `apps/web/src/app/(self-service)/portal/student/quizzes/page.tsx`
- `/portal/student/results` — `apps/web/src/app/(self-service)/portal/student/results/page.tsx`
- `/portal/student/settings` — `apps/web/src/app/(self-service)/portal/student/settings/page.tsx`
- `/portal/student/subjects/[subjectId]` — `apps/web/src/app/(self-service)/portal/student/subjects/[subjectId]/page.tsx`
- `/portal/student/subjects` — `apps/web/src/app/(self-service)/portal/student/subjects/page.tsx`
- `/portal/student/timetable` — `apps/web/src/app/(self-service)/portal/student/timetable/page.tsx`
- `/portal/student/transport` — `apps/web/src/app/(self-service)/portal/student/transport/page.tsx`

## Android Student route files

- `apps/mobile/app/(student)/attendance.tsx`
- `apps/mobile/app/(student)/calendar.tsx`
- `apps/mobile/app/(student)/campus.tsx`
- `apps/mobile/app/(student)/certificates.tsx`
- `apps/mobile/app/(student)/courses/[id].tsx`
- `apps/mobile/app/(student)/discussions.tsx`
- `apps/mobile/app/(student)/documents.tsx`
- `apps/mobile/app/(student)/examinations.tsx`
- `apps/mobile/app/(student)/examinations/[id].tsx`
- `apps/mobile/app/(student)/fees.tsx`
- `apps/mobile/app/(student)/homework.tsx`
- `apps/mobile/app/(student)/homework/[id].tsx`
- `apps/mobile/app/(student)/id-card.tsx`
- `apps/mobile/app/(student)/index.tsx`
- `apps/mobile/app/(student)/learning.tsx`
- `apps/mobile/app/(student)/lessons/[id].tsx`
- `apps/mobile/app/(student)/materials.tsx`
- `apps/mobile/app/(student)/more.tsx`
- `apps/mobile/app/(student)/notices.tsx`
- `apps/mobile/app/(student)/profile.tsx`
- `apps/mobile/app/(student)/quiz/[id].tsx`
- `apps/mobile/app/(student)/quizzes.tsx`
- `apps/mobile/app/(student)/results.tsx`
- `apps/mobile/app/(student)/search.tsx`
- `apps/mobile/app/(student)/subjects/[id].tsx`
- `apps/mobile/app/(student)/teachers.tsx`
- Layout: `apps/mobile/app/(student)/_layout.tsx` (five primary tabs with role capability gating).

## Student self-service API route files

- `apps/web/src/app/api/v1/mobile/student/campus/route.ts`
- `apps/web/src/app/api/v1/mobile/student/homework/[assignmentId]/upload/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/academics/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/attendance/correction/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/attendance/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/certificates/[id]/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/documents/[fileAssetId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/documents/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/examinations/admit-cards/[id]/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/examinations/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/fees/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/homework/attachments/[fileAssetId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/homework/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/id-card/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/id-card/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/lessons/[lessonId]/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/library/loans/[loanId]/renew/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/library/reserve/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/notices/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/photo/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/profile/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/quizzes/attempts/[attemptId]/result/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/quizzes/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/report-cards/[id]/pdf/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/report-cards/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/results/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/school-logo/route.ts`
- `apps/web/src/app/api/v1/school/self-service/student/timetable/route.ts`

## Representative automated tests

- `tests/qa/student-dashboard-metrics.test.ts`
- `apps/mobile/tests/mobile-student-workflows.test.ts`
- `apps/mobile/tests/mobile-student-security.test.ts`
- `apps/mobile/tests/visual/capture-student-phase4.test.tsx`
- `apps/mobile/src/features/academics/attendance-submission.test.ts`
- `tests/phase20/student-attendance-and-percentage.test.ts`
- `tests/phase22/results-reportcards-security-ui.test.tsx`
- `tests/phase21/fees-accounting-integration.test.ts`
- `tests/security/student-document-studio-security.test.ts`

## Backend and data boundaries

- Student identity is resolved from the verified school membership’s active StudentAccountLink. Enrollment determines class, section, branch and academic session; self-service data must remain scoped to this linked student.
- Homework, results, timetable, attendance, examinations, fees, library, transport, hostel, notices and documents use the existing PostgreSQL/Prisma-backed services.
- Student-only permissions do not authorize parent/guardian payment or school-wide student administration. Fee visibility follows the existing policy service.
- Persistence, payment sandbox, multi-school branding, document downloads and cross-portal synchronization need an isolated database/storage environment and authenticated test accounts.
