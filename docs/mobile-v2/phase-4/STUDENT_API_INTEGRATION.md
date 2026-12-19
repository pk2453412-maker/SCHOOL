# Student API Integration — Phase 4

**Backend:** Existing ERP (`/api/v1/school/self-service/student/*`, `/api/v1/school/lms/*`, `/api/v1/mobile/*`)
**Client:** `mobileApi` singleton from `@/api/session-client` (fetch-based, Bearer auth, bounded retries, single-flight token refresh)
**Endpoint constants:** `MOBILE_ENDPOINTS` from `@arclivo/api-client`

## Endpoint Coverage Matrix

| Module | Endpoint | Method | Path | Status |
|--------|----------|--------|------|--------|
| Profile | studentProfile | GET | `/api/v1/school/self-service/student/profile` | Implemented |
| Timetable | studentTimetable | GET | `/api/v1/school/self-service/student/timetable` | Implemented |
| Academics | studentAcademics | GET | `/api/v1/school/self-service/student/academics` | Implemented |
| Lesson Detail | studentLessonDetail(id) | GET | `/api/v1/school/self-service/student/lessons/{id}` | Implemented |
| Lesson Progress | studentLessonProgress(id) | POST | `/api/v1/school/lms/lessons/{id}/publish` | Implemented |
| Homework List | studentHomework | GET | `/api/v1/school/self-service/student/homework` | Implemented |
| Homework Submit | studentHomeworkSubmit(id) | POST | `/api/v1/school/lms/assignments/{id}/submit` | Implemented |
| Homework Upload | studentHomeworkUpload(id) | POST | `/api/v1/mobile/student/homework/{id}/upload` | Implemented |
| Homework Attachment | studentHomeworkAttachment(id) | GET | `/api/v1/school/self-service/student/homework/attachments/{id}` | Implemented |
| Quizzes | studentQuizzes | GET | `/api/v1/school/self-service/student/quizzes` | Implemented |
| Quiz Start | studentQuizStart(id) | POST | `/api/v1/school/lms/quizzes/{id}/start` | Implemented |
| Quiz Autosave | studentQuizAutosave(id) | POST | `/api/v1/school/lms/quiz-attempts/{id}/autosave` | Implemented |
| Quiz Submit | studentQuizSubmit(id) | POST | `/api/v1/school/lms/quiz-attempts/{id}/submit` | Implemented |
| Quiz Result | studentQuizResult(id) | GET | `/api/v1/school/self-service/student/quizzes/attempts/{id}/result` | Implemented |
| Attendance | studentAttendance | GET | `/api/v1/school/self-service/student/attendance` | Implemented |
| Attendance Correction | studentAttendanceCorrection | POST | `/api/v1/school/self-service/student/attendance/correction` | Implemented |
| Examinations | studentExaminations | GET | `/api/v1/school/self-service/student/examinations` | Implemented |
| Admit Card PDF | studentAdmitCardPdf(id) | GET | `/api/v1/school/self-service/student/examinations/admit-cards/{id}/pdf` | Implemented |
| Results | studentResults | GET | `/api/v1/school/self-service/student/results` | Implemented |
| Report Cards | studentReportCards | GET | `/api/v1/school/self-service/student/report-cards` | Defined in MOBILE_ENDPOINTS |
| Report Card PDF | studentReportCardPdf(id) | GET | `/api/v1/school/self-service/student/report-cards/{id}/pdf` | Defined in MOBILE_ENDPOINTS |
| Documents | studentDocuments | GET | `/api/v1/school/self-service/student/documents` | Implemented |
| Document File | studentDocumentFile(id) | GET | `/api/v1/school/self-service/student/documents/{id}` | Implemented |
| ID Card | studentIdCard | GET | `/api/v1/school/self-service/student/id-card` | Implemented |
| ID Card PDF | studentIdCardPdf | GET | `/api/v1/school/self-service/student/id-card/pdf` | Implemented |
| Certificates PDF | studentCertificatePdf(id) | GET | `/api/v1/school/self-service/student/certificates/{id}/pdf` | Implemented |
| Photo | studentPhoto | GET | `/api/v1/school/self-service/student/photo` | Defined in MOBILE_ENDPOINTS |
| School Logo | studentSchoolLogo | GET | `/api/v1/school/self-service/student/school-logo` | Defined in MOBILE_ENDPOINTS |
| Notices | studentNotices | GET | `/api/v1/school/self-service/student/notices` | Implemented |
| Notice Acknowledge | studentNoticeAcknowledge | PATCH | `/api/v1/school/communication/announcements` | Implemented |
| Fees | studentFees | GET | `/api/v1/school/self-service/student/fees` | Implemented |
| Library Reserve | studentLibraryReserve | POST | `/api/v1/school/self-service/student/library/reserve` | Implemented |
| Library Renew | studentLibraryRenew(id) | POST | `/api/v1/school/self-service/student/library/loans/{id}/renew` | Implemented |
| Search | studentSearch | GET | `/api/v1/school/search` | Implemented |
| Requests | studentRequests | POST | `/api/v1/school/self-service/requests` | Implemented |
| Calendar | studentCalendar | GET | `/api/v1/school/calendar` | Implemented |
| Discussions | studentDiscussions | GET | `/api/v1/school/lms/discussions` | Implemented |
| Notifications | studentNotifications | GET | `/api/v1/school/notifications` | Defined in MOBILE_ENDPOINTS |
| Dashboard | dashboard("student") | GET | `/api/v1/mobile/dashboards/student` | Implemented |

## Query Keys (`studentKeys`)

| Key | Function | Params |
|-----|----------|--------|
| dashboard | `studentKeys.dashboard()` | schoolId, userId |
| profile | `studentKeys.profile()` | academicSessionId |
| timetable | `studentKeys.timetable()` | date |
| academics | `studentKeys.academics()` | academicSessionId |
| lesson | `studentKeys.lesson()` | lessonId |
| homework | `studentKeys.homework()` | — |
| quizzes | `studentKeys.quizzes()` | — |
| attendance | `studentKeys.attendance()` | yearMonth, academicSessionId |
| examinations | `studentKeys.examinations()` | academicSessionId |
| results | `studentKeys.results()` | academicSessionId |
| documents | `studentKeys.documents()` | — |
| idCardAndCerts | `studentKeys.idCardAndCerts()` | — |
| campus | `studentKeys.campus()` | — |
| notices | `studentKeys.notices()` | — |
| fees | `studentKeys.fees()` | — |
| discussions | `studentKeys.discussions()` | classroomId |
| requests | `studentKeys.requests()` | — |

## TanStack Query Hooks

| Hook | File | Purpose |
|------|------|---------|
| useStudentDashboard | student-queries.ts | Daily dashboard data |
| useStudentProfile | student-queries.ts | Student profile with session selector |
| useStudentTimetable | student-queries.ts | Timetable for a date |
| useStudentAcademics | student-queries.ts | Subjects, teachers, courses, materials |
| useStudentLessonDetail | student-queries.ts | Single lesson detail |
| useTrackLessonProgress | student-queries.ts | Mark lesson opened/completed |
| useStudentHomework | student-queries.ts | Homework assignments |
| useStudentQuizzes | student-queries.ts | Online quizzes |
| useStudentAttendance | student-queries.ts | Attendance records |
| useSubmitAttendanceCorrection | student-queries.ts | Submit attendance correction |
| useStudentExaminations | student-queries.ts | Examination list |
| useStudentResults | student-queries.ts | Published results |
| useStudentDocuments | student-queries.ts | Document list |
| useStudentIdCardAndCerts | student-queries.ts | ID card and certificates |
| useStudentCampus | student-queries.ts | Library, transport, hostel |
| useReserveLibraryBook | student-queries.ts | Reserve library book |
| useRenewLibraryLoan | student-queries.ts | Renew library loan |
| useStudentNotices | student-queries.ts | Notices and events |
| useStudentFees | student-queries.ts | Fee information |

## Security Patterns

- All paths are relative `/api/v1/` — no embedded host, protocol, or tokens in URLs
- Bearer token from in-memory auth store (never persisted to disk)
- Refresh token in Expo SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`)
- Single-flight token refresh on 401
- Bounded retries for 408/502/504
- AbortSignal support for request cancellation
- Correlation IDs for request tracing
- `assertRelativeApiPath()` validates all request paths
- Query cache cleared on logout, school switch, role switch, session revocation
- Sensitive data cached under `timetable_non_sensitive` and `school_notices_summary` categories only
- Offline cache purged on logout via `clearStudentLocalWorkspaceData()`