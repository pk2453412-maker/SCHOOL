# Student Academic API Integration Matrix (Phase 2)

| Feature | Endpoint | Method | Auth / Scope | Key Contract Notes |
| --- | --- | --- | --- | --- |
| Extended Profile & Sessions | `/api/v1/school/self-service/student/profile` | GET | Own active student link | Returns `availableSessions`, class/section, guardians |
| Timetable & Weekly Grid | `/api/v1/school/self-service/student/timetable?date=` | GET | Own enrollment class/section | Returns `slots`, `weekDays`, `examSchedules`, overrides, holidays |
| Academics Workspace | `/api/v1/school/self-service/student/academics` | GET | Own enrollment class/session | Returns `subjects` (`syllabus`, `teachers`), `courses` (`lessons` w/ `opened`/`completed`), `materials` (`streamUrl`) |
| Lesson Detail Reader | `/api/v1/school/self-service/student/lessons/[lessonId]` | GET | Published + class match | Returns `blocks`, `resources`, `progress`, `prev/nextLessonId` |
| Lesson View / Completion | `/api/v1/school/lms/lessons/[id]/publish` | POST | `school.lms.progress.view` + self student | `{ action: "OPENED" \| "COMPLETED" }` |
| Material Streaming / Preview | `/api/v1/school/lms/materials/[id]/stream` | GET | Tenant + published scope | Authorized private file range streaming (PDF, image, video) |
| Homework Listing | `/api/v1/school/self-service/student/homework` | GET | Audience-scoped active enrollment | Published assignments + own submissions/grades/feedback |
| Homework Attachment Upload | `/api/v1/mobile/student/homework/[assignmentId]/upload` | POST | Active student link | Multipart `file` upload (PDF/image/doc, <=15 MB), returns `fileAssetId` |
| Homework Draft / Submit / Resubmit | `/api/v1/school/lms/assignments/[id]/submit` | POST | `school.lms.assignments.submit` | `{ submissionIdempotencyKey, action: "SAVE_DRAFT" \| "SUBMIT" \| "RESUBMIT", responseText, attachmentAssetIds }` |
| Attendance Workspace | `/api/v1/school/self-service/student/attendance?yearMonth=&academicSessionId=` | GET | Own student link | Authoritative policy %, `calendarDays`, `unmarkedDays` excluded from absences |
| Examinations Workspace | `/api/v1/school/self-service/student/examinations` | GET | Published schedule only | `schedule`, `admitCard.pdfUrl`, `preparation` (syllabus, materials, practice quizzes) |
| Admit Card PDF | `/api/v1/school/self-service/student/examinations/admit-cards/[id]/pdf` | GET | Own issued admit card | Official PDF binary |
| Quizzes List & Runner | `/api/v1/school/self-service/student/quizzes` + `/api/v1/school/lms/quizzes/[id]/start` + `autosave` + `submit` + `result` | GET/POST | Server-authoritative timer & release guard | `StudentQuizzesPanel` |
| Results & Report Cards | `/api/v1/school/self-service/student/results?academicSessionId=` | GET | Published results only | `results`, `reportCards`, `availableSessions`, `isArchivedSession` |
| Report Card PDF | `/api/v1/school/self-service/student/report-cards/[id]/pdf` | GET | Own published report card | Official PDF binary |
| Notices & Events | `/api/v1/school/self-service/student/notices` | GET | Branch/class/section/student audience | Announcements, notices, approved school events |
