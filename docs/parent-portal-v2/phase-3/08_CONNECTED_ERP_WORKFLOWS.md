# Phase 3 — Connected ERP Workflows

- Student Portal 2.0, Teacher Portal, School Admin, Finance, Library, Examinations, Attendance, LMS, and Mobile APIs share the exact same PostgreSQL-backed services (`parent-portal.service.ts`, `parent-meetings.service.ts`, `inbox-announcements.service.ts`, `marks-results.service.ts`, `lms-assignments-quizzes.service.ts`).
- Automated regression verification executed: **51/51 test files, 182/182 tests PASS** across web self-service, core ERP packages, document artifacts, document security, and React Native mobile app.
- Live database cross-portal E2E (Teacher → Student → Parent, Finance sandbox checkout → Receipt, Librarian loan → Parent renewal, Warden hostel leave) is **BLOCKED** pending QA Compose PostgreSQL (`127.0.0.1:55433`) startup and seeding.
