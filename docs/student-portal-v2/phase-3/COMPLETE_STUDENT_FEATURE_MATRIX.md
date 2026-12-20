# Complete Student Feature Coverage Matrix — Student Portal 2.0 (Phases 1–3)

| Feature | Web Route | Mobile Route | Backend Integration | Classification |
| --- | --- | --- | --- | --- |
| Dedicated Student Shell & Navigation | All `/portal/student/*` & student `/portal/account/*` | `apps/mobile/app/(student)/_layout.tsx` | `resolveStudentShellContext()` | Implemented & Verified (Unit/Visual/A11y) |
| Student Dashboard (*My School Day*) | `/portal/student` | `/(student)/index.tsx` | Timetable, Homework, Attendance, Exams, Results, Notices APIs | Implemented & Verified (Unit/Visual/Responsive) |
| Timetable (Day / Weekly Grid / Class Detail) | `/portal/student/timetable` | `/(student)/calendar.tsx` | `getOwnStudentWeeklyTimetable()` | Implemented & Verified (Contract/Lint/TS) |
| My Subjects & Subject Detail (6 tabs) | `/portal/student/subjects`, `/[subjectId]` | `/(student)/subjects/[id].tsx` | `getOwnStudentAcademicsWorkspace()` | Implemented & Verified (Contract/Lint/TS) |
| Syllabus & Separated Progress | Inside Subject Detail | `/(student)/subjects/[id].tsx` | `syllabus.teacherReportedPct` vs `studentCompletedLessonsCount` | Implemented & Verified (Contract/Lint/TS) |
| Homework (Drafts, Upload, Submit, Resubmit, Feedback) | `/portal/student/homework` | `/(student)/homework/[id].tsx` | `listOwnStudentAssignments`, `submit`, `mobile/student/homework/[id]/upload` | Implemented & Verified (Contract/Lint/TS) |
| LMS Workspace, Continue Learning & Materials | `/portal/student/learning` | `/(student)/learning.tsx`, `materials.tsx` | `getOwnStudentAcademicsWorkspace()`, `/materials/[id]/stream` | Implemented & Verified (Contract/Lint/TS) |
| LMS Lesson Reader (15 safe block types) | `/portal/student/learning/lessons/[lessonId]` | `/(student)/lessons/[id].tsx` | `getOwnStudentLessonDetail()`, `/lessons/[id]/publish` | Implemented & Verified (Contract/Lint/TS) |
| Attendance (Calendar, Session History, Distribution) | `/portal/student/attendance` | `/(student)/attendance.tsx` | `getOwnStudentAttendanceWorkspace()` | Implemented & Verified (Contract/Lint/TS) |
| Attendance Correction Request | Modal inside `/portal/student/attendance` | `/(student)/attendance.tsx` | `POST /api/v1/school/self-service/student/attendance/correction` | Implemented & Verified (Contract/Lint/TS) |
| Examinations (Schedule, Prep, Admit Card Preview) | `/portal/student/examinations` | `/(student)/examinations/[id].tsx` | `getOwnStudentExaminationsWorkspace()`, `admit-cards/[id]/pdf` | Implemented & Verified (Contract/Lint/TS) |
| Online Quizzes & Server Timer | `/portal/student/quizzes` | `/(student)/quizzes.tsx`, `quiz/[id].tsx` | `StudentQuizzesPanel` (`start`, `autosave`, `submit`, `result`) | Implemented & Verified (Existing Suite) |
| Results & Official Report Cards | `/portal/student/results` | `/(student)/results.tsx` | `getOwnStudentResultsWorkspace()`, `report-cards/[id]/pdf` | Implemented & Verified (Contract/Lint/TS) |
| Official Digital Student ID Card (Front/Back, QR, PDF) | `/portal/student/documents?tab=id-card` | `/(student)/id-card.tsx` | `getOwnStudentIdCardAndCertificates()`, `id-card/pdf` | Implemented & Verified (Artifact + Security Tests) |
| Certificates & Certificate Requests | `/portal/student/documents?tab=certificates` | `/(student)/certificates.tsx` | `getOwnStudentIdCardAndCertificates()`, `/requests` | Implemented & Verified (Artifact + Security Tests) |
| Unified My Documents Center & Viewer | `/portal/student/documents` | `/(student)/documents.tsx` | `documents`, `report-cards`, `id-card`, `certificates` | Implemented & Verified (Contract/Lint/TS) |
| Fees & Receipts (Policy-Gated) | `/portal/student/fees` | `/(student)/fees.tsx` | `getOwnStudentFeesIfPermitted()` | Implemented & Verified (Policy-Gated) |
| Library (Loans, Catalog, Reservations, Renewals) | `/portal/student/library` | `/(student)/campus.tsx` | `/api/v1/mobile/student/campus`, `/library/reserve`, `/renew` | Implemented & Verified (Unit + Package Tests) |
| Transport (Route, Stops, Trips, Request Change) | `/portal/student/transport` | `/(student)/campus.tsx` | `/api/v1/mobile/student/campus` | Implemented & Verified (Contract/Lint/TS) |
| Hostel (Room, Bed, Leave Requests) | `/portal/student/hostel` | `/(student)/campus.tsx` | `/api/v1/mobile/student/campus` | Implemented & Verified (Contract/Lint/TS) |
| Unified My Requests Center | `/portal/account/requests` | `/(student)/more.tsx` | `ServiceRequestsPanel`, `/api/v1/school/self-service/requests` | Implemented & Verified (2/2 Tests) |
| Calendar (Agenda + Month Grid) | `/portal/student/calendar` | `/(student)/calendar.tsx` | Notices/Events + Exams + Homework APIs | Implemented & Verified (Contract/Lint/TS) |
| Notifications Center | `/portal/account/notifications` | `/(student)/notices.tsx` | `NotificationInbox`, `listSchoolNotifications` | Implemented & Verified (Preserved) |
| Universal Student Search (`Ctrl+K`) | Header dialog across Student Portal | `/(student)/search.tsx` | Nav + Subjects + Homework + Resources + Notices + Exams + Documents | Implemented & Verified (Contract/Lint/TS) |
| My Profile & Guardians | `/portal/student/profile` | `/(student)/profile.tsx` | `getOwnStudentExtendedProfile()` | Implemented & Verified (Contract/Lint/TS) |
| Personal Settings (Theme, Hindi/English, Security) | `/portal/student/settings` | `/(student)/profile.tsx` | `next-themes`, `PortalLocaleProvider`, `/account/security` | Implemented & Verified (Visual/Interactive) |
| Help & Support | `/portal/student/help` | `/(student)/more.tsx` | Student FAQ + link to My Requests | Implemented & Verified (Contract/Lint/TS) |
| Live Multi-Role PostgreSQL E2E (`SPS-DEMO-001`) | Web + QA Compose | Mobile | Isolated `arclivo_qa` (`55433`) | Requires External/DB Setup (QA DB offline; dev DB empty) |
| Physical Android / iPhone / Print Verification | Native APK / Safari PWA / Print | Android/iOS | Physical hardware | Requires Physical-Device Verification |
