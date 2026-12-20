# Parent Portal — Complete Feature Matrix (Phases 1–3)

| Module | Implementation | Functional Test | Visual Test | Integration Test | Status |
|---|---|---|---|---|---|
| Dashboard & Child Summary | Implemented (`ParentDashboardView`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB 55433 offline) | PARTIAL |
| My Children & Multi-Child Switcher | Implemented (`ParentChildrenView`, `ChildSwitcher`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Calendar | Implemented (`ParentCalendarView`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Timetable | Implemented (`ParentTimetableView`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Attendance | Implemented (`ParentAttendanceView`) | PASS (3/3) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Subjects & Syllabus | Implemented (`ParentSubjectsView`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Homework & Assignments | Implemented (`ParentHomeworkView`) | PASS (Vitest) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Learning Resources / LMS | Implemented (`ParentLearningView`) | PASS (1/1) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Examinations, Results & Report Cards | Implemented (`ParentExaminationsView`) | PASS (7/7 domain) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Fees, Payments & Receipts | Upgraded (`fees/page.tsx`, `payments/page.tsx`, `ParentFinanceCenter`) | PASS (1/1) | BLOCKED (PID 9780) | BLOCKED (sandbox + QA DB) | PARTIAL |
| Documents & Digital Student ID | Implemented (`ParentDocumentsView`) | PASS (2/2 + doc studio 9/9) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Transport (Conditional) | Implemented (`ParentTransportView`) | PASS (nav gate) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Library (Conditional) | Implemented (`ParentLibraryView`) | PASS (6/6 domain + nav gate) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Hostel (Conditional) | Implemented (`ParentHostelView`) | PASS (nav gate) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Leave & Requests Center | Upgraded (`leave/page.tsx`, `/portal/account/requests`) | PASS (2/2) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Teacher Communication | Implemented (`ParentMessagesView`) | PASS (ESLint/TS) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Parent-Teacher Meetings | Upgraded (`meetings/page.tsx`) | PASS (5/5) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| School Announcements | Implemented (`ParentAnnouncementsView`) | PASS (ESLint/TS) | BLOCKED (PID 9780) | BLOCKED (QA DB) | PARTIAL |
| Mobile App (React Native / Expo) | Existing shared API architecture audited | PASS (22/22, 95/95) | NOT TESTED (device) | BLOCKED (device/build) | PARTIAL |
