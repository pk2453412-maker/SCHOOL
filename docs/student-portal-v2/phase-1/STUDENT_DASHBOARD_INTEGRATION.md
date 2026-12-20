# Student Dashboard Integration

## Concept: My School Day

`apps/web/src/features/student-portal/StudentDashboardView.tsx` loads every section independently from existing server-authorized endpoints. Failed requests never fall back to `0` or fake data; each section displays an explicit retryable error state.

| Dashboard Section | API Endpoint | Server Service |
| --- | --- | --- |
| Identity & School Header | Server Component (`portal/student/page.tsx`) | `getOwnStudentExtendedProfile()` |
| Sidebar Capabilities | Server Layout (`(self-service)/layout.tsx`) | `resolveStudentShellContext()` |
| Next Class & Today's Schedule | `GET /api/v1/school/self-service/student/timetable?date=...` | `getOwnStudentWeeklyTimetable()` |
| Homework Due & Pending Metric | `GET /api/v1/school/self-service/student/homework` | `listOwnStudentAssignments()` |
| Attendance Summary & % Metric | `GET /api/v1/school/self-service/student/attendance` | `getOwnStudentAttendanceWorkspace()` |
| Upcoming Examinations | `GET /api/v1/school/self-service/student/examinations` | `getOwnStudentExaminationsWorkspace()` |
| Academic Performance & Results | `GET /api/v1/school/self-service/student/results` | `getOwnStudentResultsWorkspace()` |
| Notices & Updates | `GET /api/v1/school/self-service/student/notices` | `getOwnStudentNoticesAndEvents()` |
| Contextual Student Search | Academics + Homework + Notices APIs + Nav | Student-only records only |
| Conditional Campus Services | `GET /api/v1/mobile/student/campus` | `getStudentLibraryAndTransportOverview()` |
| Conditional Fees | `GET /api/v1/school/self-service/student/fees` | `getOwnStudentFeesIfPermitted()` |
