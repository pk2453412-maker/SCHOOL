# Phase 2 — Academic Feature Inventory

| Capability | Classification | Route | Backend Service / API |
|---|---|---|---|
| Daily & Weekly Timetable | Implemented (UI + API) | `/portal/parent/timetable` | `GET /api/v1/school/self-service/parent/timetable` |
| Monthly Attendance Calendar & History | Implemented (UI + API) | `/portal/parent/attendance` | `GET /api/v1/school/self-service/parent/attendance/detail` |
| Subjects & Syllabus Completion | Implemented (UI + API) | `/portal/parent/subjects` | `GET /api/v1/school/self-service/parent/academics` |
| Homework & Assignments (Read-Only Monitoring) | Implemented (UI + API) | `/portal/parent/homework` | `GET /api/v1/school/self-service/parent/homework`, `/[id]` |
| LMS Learning Resources | Implemented (Reused Panel) | `/portal/parent/learning` | Existing `StudentLearningPanel` (`studentId` scoped) |
| Examination Schedules & Admit Cards | Implemented (UI + API) | `/portal/parent/examinations` | `GET /api/v1/school/self-service/parent/examinations` |
| Published Results & Performance Trends | Implemented (UI + API) | `/portal/parent/examinations` | `getVerifiedGuardianExaminationsOverview` |
| Official Report Cards (PDF) | Implemented (UI + API) | `/portal/parent/examinations` | `/api/v1/school/self-service/parent/report-cards/[id]/pdf` |
| Teacher Directory & Messaging | Implemented (UI + API) | `/portal/parent/messages` | `GET/POST /api/v1/school/self-service/parent/messages`, `/[conversationId]` |
| Parent-Teacher Meetings (PTM) | Implemented (UI + API) | `/portal/parent/meetings` | `GET/POST /api/v1/school/self-service/parent/meetings` |
| School Announcements & Acknowledgement | Implemented (UI + API) | `/portal/parent/announcements` | `GET/PATCH /api/v1/school/communication/announcements` |
| Academic Calendar | Implemented (UI + API) | `/portal/parent/calendar` | `GET /api/v1/school/self-service/parent/calendar` |
| Fees, Payments, Receipts | Existing (Phase 3 visual polish) | `/portal/parent/fees`, `/payments` | Existing finance routes |
| Documents, ID Card, Certificates | Existing (Phase 3 unification) | `/portal/parent/documents` | Existing document routes |
| Library, Transport, Hostel | Backend API ready (Phase 3 UI) | Pending Phase 3 | Existing `/library`, `/transport-hostel` APIs |
