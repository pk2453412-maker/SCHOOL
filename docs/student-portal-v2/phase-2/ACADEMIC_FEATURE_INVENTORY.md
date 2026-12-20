# Academic Feature Inventory — Student Portal 2.0 (Phase 2)

| Module | Status | Student Route | Backend Service / API |
| --- | --- | --- | --- |
| Personalized Dashboard (My School Day) | Implemented (Phase 1 + 2) | `/portal/student` | Profile, Timetable, Homework, Attendance, Exams, Results, Notices |
| Timetable (Day / Weekly Grid / Class Detail Drawer) | Complete | `/portal/student/timetable` | `GET /api/v1/school/self-service/student/timetable?date=...` |
| My Subjects Directory | Complete (exact contract) | `/portal/student/subjects` | `GET /api/v1/school/self-service/student/academics` |
| Subject Detail Workspace (6 tabs) | New & Complete | `/portal/student/subjects/[subjectId]` | `academics` + `homework` APIs |
| Syllabus & Chapter Progress | Complete (separated metrics) | Inside Subject Detail (`Syllabus` & `Progress` tabs) | `academics` (`syllabus.teacherReportedPct` vs `studentCompletedLessonsCount`) |
| Homework & Assignments | Upgraded | `/portal/student/homework` | `GET /homework` + `POST /assignments/[id]/submit` + `POST /mobile/student/homework/[id]/upload` |
| Assignment Drafts & Resubmission | Complete | Inside Homework workspace | `submitAssignmentSchema` (`SAVE_DRAFT`, `SUBMIT`, `RESUBMIT`) |
| Teacher Feedback & Marks | Complete | Inside Homework workspace | Published `feedbacks` & `grade` |
| LMS Workspace & Continue Learning | Complete (exact contract) | `/portal/student/learning` | `GET /academics` (`courses`, `lessons`, `opened`, `completed`) |
| LMS Lesson Reader (15 safe block types) | New & Complete | `/portal/student/learning/lessons/[lessonId]` | `GET /lessons/[lessonId]` + `POST /lms/lessons/[id]/publish` (`OPENED`/`COMPLETED`) |
| Study Material Library & Protected Preview | Complete | Inside Learning Resources | `GET /lms/materials/[id]/stream` (PDF/Image/Video modal, no autoplay) |
| Attendance (Session selector, Calendar, Date Inspector, Distribution) | Upgraded | `/portal/student/attendance` | `GET /attendance?yearMonth=...&academicSessionId=...` |
| Examinations (Schedule, Instructions, Prep, Admit Card Preview) | Upgraded | `/portal/student/examinations` | `GET /examinations` + `admit-cards/[id]/pdf` |
| Online Quizzes & Assessments | Existing full runner preserved | `/portal/student/quizzes` | `GET /quizzes`, `start`, `autosave`, `submit`, `result` |
| Results & Report Cards (Session selector, Trends, PDF Preview) | Upgraded | `/portal/student/results` | `GET /results?academicSessionId=...` + `report-cards/[id]/pdf` |
| Unified Academic Calendar (Agenda + Month Grid) | Upgraded | `/portal/student/calendar` | Events + Exam schedules + Homework due dates |
