# 01 — Mobile App Feature Inventory (Teacher)

Source audited: `apps/mobile/app/(teacher)/` (28 screen/layout files) and `apps/mobile/src/features/teacher/`.

## Bottom Navigation Tabs (`apps/mobile/app/(teacher)/_layout.tsx`)

| Tab | Route | Icon | Purpose |
| --- | --- | --- | --- |
| Home | `/(teacher)/index` | `Home` | Personalized daily overview, next period, 4 KPI tiles, 6 quick actions, class teacher shortcut, today's timetable, upcoming exams, announcements |
| Classes | `/(teacher)/classes` | `BookOpen` | Assigned classes and sections list |
| Attendance | `/(teacher)/attendance` | `CheckSquare` | Student attendance marking |
| Tasks | `/(teacher)/tasks` | `ClipboardList` | Prioritized pending teacher actions |
| More | `/(teacher)/more` | `Menu` | Secondary teaching tools, Employee Self-Service, notifications, offline queue, QR scanner, profile/settings, security, help, sign out |

## Complete Mobile Teacher Screens (28 files)

| # | Mobile File | Route | Primary API / Query |
| --- | --- | --- | --- |
| 1 | `_layout.tsx` | Tab shell | `WorkspaceRouteGuard group="TEACHER"` |
| 2 | `index.tsx` | `/(teacher)` | `GET /api/v1/mobile/dashboards/teacher` |
| 3 | `classes.tsx` | `/(teacher)/classes` | `GET /api/v1/school/self-service/teacher/classes` |
| 4 | `classes/[id].tsx` | `/(teacher)/classes/[id]` | `GET /api/v1/school/self-service/teacher/classes?classId=...` |
| 5 | `schedule.tsx` | `/(teacher)/schedule` | `GET /api/v1/school/self-service/teacher/schedule` |
| 6 | `attendance.tsx` | `/(teacher)/attendance` | `GET/POST /api/v1/school/attendance/students/*` |
| 7 | `attendance-history.tsx` | `/(teacher)/attendance-history` | `GET /api/v1/school/self-service/teacher/attendance/history` |
| 8 | `class-teacher.tsx` | `/(teacher)/class-teacher` | `GET/POST /api/v1/school/self-service/teacher/class-teacher` |
| 9 | `homework.tsx` | `/(teacher)/homework` | `GET /api/v1/school/lms/assignments` |
| 10 | `homework/[id].tsx` | `/(teacher)/homework/[id]` | `GET /api/v1/school/lms/assignments` + submissions |
| 11 | `homework-create.tsx` | `/(teacher)/homework-create` | `POST /api/v1/school/lms/assignments` |
| 12 | `submission-review.tsx` | `/(teacher)/submission-review` | `GET /api/v1/school/lms/submissions` |
| 13 | `syllabus.tsx` | `/(teacher)/syllabus` | `/api/v1/school/lms/syllabus` |
| 14 | `lesson-plans.tsx` | `/(teacher)/lesson-plans` | `GET/POST /api/v1/school/self-service/teacher/lesson-plans` |
| 15 | `materials.tsx` | `/(teacher)/materials` | `/api/v1/school/lms/materials` |
| 16 | `quizzes.tsx` | `/(teacher)/quizzes` | `/api/v1/school/lms/quizzes` |
| 17 | `examinations.tsx` | `/(teacher)/examinations` | `GET /api/v1/school/self-service/teacher/marks/examinations` |
| 18 | `marks.tsx` | `/(teacher)/marks` | `GET/POST /api/v1/school/self-service/teacher/marks/[examinationId]` |
| 19 | `students.tsx` | `/(teacher)/students` | `GET /api/v1/school/self-service/teacher/students` |
| 20 | `students/[id].tsx` | `/(teacher)/students/[id]` | `GET /api/v1/school/self-service/teacher/students/[id]` |
| 21 | `analytics.tsx` | `/(teacher)/analytics` | `GET /api/v1/school/self-service/teacher/analytics` |
| 22 | `messages.tsx` | `/(teacher)/messages` | `GET /api/v1/school/self-service/teacher/messages` |
| 23 | `conversations/[id].tsx` | `/(teacher)/conversations/[id]` | `GET/POST /api/v1/school/self-service/teacher/messages/[conversationId]` |
| 24 | `announcements.tsx` | `/(teacher)/announcements` | `GET/POST /api/v1/school/self-service/teacher/announcements` |
| 25 | `meetings.tsx` | `/(teacher)/meetings` | `GET/PATCH /api/v1/school/self-service/teacher/meetings` |
| 26 | `tasks.tsx` | `/(teacher)/tasks` | `GET /api/v1/school/self-service/teacher/tasks` |
| 27 | `search.tsx` | `/(teacher)/search` | Teacher-scoped students + navigation |
| 28 | `more.tsx` | `/(teacher)/more` | Secondary links + shared `(shared)/*` routes |

## Shared Mobile Routes Reachable from `more.tsx`
- Notifications (`/(shared)/notifications`)
- Offline Queue (`/(shared)/offline-queue`) — mobile-specific hardware/network capability
- Scan QR / Barcode (`/(shared)/scanner`) — mobile-specific camera capability
- Profile & Preferences (`/(shared)/settings`)
- Security (`/(shared)/security`)
- Help & Support (`/(shared)/requests`)
- Workspace Switcher (`/(workspace)/select`) — for multi-role accounts
- Employee Self-Service routes (`/(employee)/*`: attendance, check-in/out, leave, payslips, documents, assets)
