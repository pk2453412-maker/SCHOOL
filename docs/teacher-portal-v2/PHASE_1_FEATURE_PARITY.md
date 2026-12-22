# Teacher Portal 2.0 — Phase 1 feature parity

Discovery source: `apps/mobile/app/(teacher)` (27 routed screens; `_layout.tsx` is navigation-only).
Statuses below describe source inspection only unless runtime verification is noted. “Existing” means a web
route or service exists; it does not certify end-to-end parity.

| Feature/module | Mobile source | Mobile actions | Existing API/service | Website route/status | Phase 1 status |
| --- | --- | --- | --- | --- | --- |
| Home | `app/(teacher)/index.tsx` | Teacher dashboard, assignments, shortcuts | Teacher portal services/APIs | `/portal/teacher` dedicated workspace; `/portal/teacher-workspace` ERP entry; PARTIAL | PARTIAL |
| Classes | `classes.tsx` | Browse assigned classes | LMS classrooms / teacher assignments | `/portal/teacher/classes`; `/portal/teacher-workspace`; EXISTING/PARTIAL | PARTIAL |
| Class detail | `classes/[id].tsx` | Open class detail/actions | LMS/teacher APIs | `/portal/classes/[not established]`; MISSING/PARTIAL | REQUIRES PHASE 2 |
| Attendance | `attendance.tsx` | Mark/review period or daily attendance | Attendance APIs and teacher portal services | `/portal/teacher-workspace` assigned-class panel; `/portal/attendance/students/mark`; EXISTING/PARTIAL | PARTIAL |
| Attendance history | `attendance-history.tsx` | Filter/view history | Teacher attendance history API | `/portal/attendance-reports` / `/portal/attendance/reports`; PARTIAL | REQUIRES PHASE 2 |
| Tasks | `tasks.tsx` | Review pending teaching work | Teacher unified task service/API | `/portal/tasks`; PARTIAL | PARTIAL |
| More | `more.tsx` | Open teaching, communication, personal and account destinations | Mixed mobile capabilities | `/portal/teacher` and shared portal shell; PARTIAL | PARTIAL |
| Schedule | `schedule.tsx` | View teaching timetable | Teacher schedule/timetable services | `/portal/timetable`; EXISTING/PARTIAL | PARTIAL |
| Students | `students.tsx` | Browse scoped students | Teacher scoped-student APIs | `/portal/students`; scope parity not verified | REQUIRES PHASE 2 |
| Student detail | `students/[id].tsx` | Open scoped student detail | Teacher scoped student profile API | `/portal/students/[studentId]`; scope parity not verified | REQUIRES PHASE 2 |
| Homework | `homework.tsx` | List/filter homework | LMS homework APIs | `/portal/lms/homework`; EXISTING/PARTIAL | PARTIAL |
| Homework create | `homework-create.tsx` | Create homework | LMS homework APIs | `/portal/lms/homework`; implementation parity not verified | REQUIRES PHASE 2 |
| Homework detail | `homework/[id].tsx` | Open and manage homework | LMS homework APIs | `/portal/lms/homework`; detail route not established | REQUIRES PHASE 2 |
| Submission review | `submission-review.tsx` | Review submissions | LMS submission APIs | `/portal/lms/submissions`; EXISTING/PARTIAL | PARTIAL |
| Learning materials | `materials.tsx` | Browse/create materials | LMS materials/services | `/portal/learning-materials` and `/portal/lms/materials`; PARTIAL | PARTIAL |
| Lesson plans | `lesson-plans.tsx` | Plan lessons | LMS lesson-plan APIs | `/portal/teacher/lesson-plans`, `/portal/lms/lesson-plans`; EXISTING/PARTIAL | PARTIAL |
| Syllabus | `syllabus.tsx` | Track syllabus progress | LMS syllabus APIs | `/portal/lms/syllabus`; EXISTING/PARTIAL | REQUIRES PHASE 2 |
| Examinations | `examinations.tsx` | Open assigned examinations | Examination APIs | `/portal/examinations`; EXISTING/PARTIAL | PARTIAL |
| Marks | `marks.tsx` | Enter and review marks | Teacher marks/examination APIs | `/portal/marks-entry`; EXISTING/PARTIAL | REQUIRES PHASE 2 |
| Quizzes | `quizzes.tsx` | Manage quizzes/attempt review | LMS quiz APIs | `/portal/lms/quizzes`; EXISTING/PARTIAL | REQUIRES PHASE 2 |
| Analytics | `analytics.tsx` | Review academic analytics | Teacher academic analytics API | `/portal/analytics/academics` and `/portal/analytics/lms`; permission parity not verified | REQUIRES PHASE 2 |
| Class teacher workspace | `class-teacher.tsx` | Homeroom workflows | Teacher class-teacher services | `/portal/teacher-workspace`; no complete dedicated web homeroom route | REQUIRES PHASE 2 |
| Announcements | `announcements.tsx` | Create/read class announcements | Teacher announcements API | `/portal/announcements`; EXISTING/PARTIAL | PARTIAL |
| Messages | `messages.tsx` | Parent messages inbox | Teacher moderated messages API | `/portal/messages`; `/portal/teacher/` meeting inbox is separate | PARTIAL |
| Conversation detail | `conversations/[id].tsx` | Read/reply to a conversation | Teacher moderated thread/reply APIs | `/portal/messages` or moderation route; exact detail parity not established | REQUIRES PHASE 2 |
| Meetings | `meetings.tsx` | Review/manage PTM meetings | Teacher meetings service/API | `/portal/teacher/meetings`; EXISTING/PARTIAL | PARTIAL |
| Search | `search.tsx` | Search assigned teaching context | Global search service | `/portal/search`; permission parity not verified | REQUIRES PHASE 2 |

## Additional mobile capabilities reached from Teacher More

- Personal attendance, leave and payslips: employee workspace routes `/portal/employee/*`.
- Workspaces/context: `/portal/self-service`.
- Notifications: `/portal/account/notifications`.
- Offline queue: no confirmed dedicated web equivalent.
- Scan QR/barcode: shared portal scanner/routes require assignment.
- Profile/preferences/security/support: account and shared portal routes.

## Phase 1 implementation status

- Canonical dedicated teacher web workspace: `/portal/teacher` (self-service shell).
- Compatibility ERP entry: `/portal/teacher-workspace`.
- Shared workspace UI: assigned classrooms and existing attendance panel.
- Complete mobile feature parity: not established; numerous detail/create/edit and synchronization workflows remain Phase 2.
- Runtime verification: not completed in this pass; database/login/browser/device evidence is therefore unavailable.
