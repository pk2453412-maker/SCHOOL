# Phase 2 — Academic Backend Integration

Zero schema migrations or duplicate tables were created. Every Phase 2 view calls existing tenant-isolated, PostgreSQL-backed APIs:
- `GET /api/v1/school/self-service/parent/timetable` → `getVerifiedGuardianChildTimetable`
- `GET /api/v1/school/self-service/parent/attendance/detail` → `getVerifiedGuardianAttendanceDetail` (`calculateStudentAttendancePercentage`)
- `GET /api/v1/school/self-service/parent/academics` → `getVerifiedGuardianAcademicsOverview` (`calculateSyllabusCompletion`)
- `GET /api/v1/school/self-service/parent/homework` → `listVerifiedGuardianAssignments`
- `GET /api/v1/school/self-service/parent/homework/[id]` → `getVerifiedGuardianHomeworkDetail`
- `GET /api/v1/school/self-service/parent/examinations` → `getVerifiedGuardianExaminationsOverview`
- `GET /api/v1/school/self-service/parent/results` → `listVerifiedGuardianStudentResults`
- `GET /api/v1/school/self-service/parent/report-cards/[id]/pdf` → `listVerifiedGuardianReportCards`
- `GET/POST /api/v1/school/self-service/parent/messages` → `getVerifiedGuardianTeachersAndThreads` / `sendVerifiedGuardianTeacherMessage`
- `GET /api/v1/school/self-service/parent/messages/[conversationId]` → `getVerifiedGuardianThreadDetail`
- `GET/POST /api/v1/school/self-service/parent/meetings` → `getParentTeacherMeetingOverview` / `bookParentTeacherMeeting`
- `GET/PATCH /api/v1/school/communication/announcements` → `listSchoolAnnouncements` / `acknowledgeAnnouncement` (`LINKED_GUARDIAN` audience scoping)
- `GET /api/v1/school/self-service/parent/calendar` → `getVerifiedGuardianSchoolCalendar`
- `GET /api/v1/school/fees/students/[studentId]/ledger` → existing student ledger route
