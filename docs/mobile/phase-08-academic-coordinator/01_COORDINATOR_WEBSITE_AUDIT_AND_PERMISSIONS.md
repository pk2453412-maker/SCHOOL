# 01 — Academic Coordinator Website Audit & Permission Matrix (Phase 08)

## Actual Role Identifier & Scope
Audited directly from `packages/permissions/src/registry/role-registry.ts:1576-1700` and web portals (`apps/web/src/app/(portal)/portal/{academics,lms}/*`):
- **Role key:** `ACADEMIC_COORDINATOR`
- **Display name:** `Academic Coordinator`
- **Scope:** `BRANCH` / `SCHOOL` academic oversight within assigned school, branch, and academic session
- **Workspace location:** Dedicated `/(academic-coordinator)` route group inside the existing shared school-branded app (`apps/mobile`). **No separate Academic Coordinator APK.**

## Permission Boundaries (`ACADEMIC_COORDINATOR` vs Other Roles)
| Domain / Capability | Authorized for `ACADEMIC_COORDINATOR` | Denied / Excluded |
| --- | --- | --- |
| Dashboard / Calendar / Tasks / Search | `school.dashboard.view`, `school.calendar.view`, `school.tasks.view`, `school.search.use` | Platform admin, school settings, billing |
| Academic Structure | `academic_sessions.view`, `classes.view`, `sections.view`, `subjects.view`, `curriculum.view`, `academics.view` | Finance, HR, Payroll, Fee collection |
| Teacher Allocation & Workload | `teachers.view`, `academics.assign_teachers`, `academics.assign_class_teachers`, `academics.view_workload` | Employee salary/HR files, recruitment |
| Timetable & Substitutions | `timetable.view`, `timetable.generate`, `timetable.update`, `timetable.approve`, `timetable.publish`, `timetable.manage_substitutions` | Finance / Fee approvals |
| LMS, Lesson Plans & Syllabus | `school.lms.view`, `school.lms.lesson_plans.approve`, `school.lms.assignments.review`, `school.lms.progress.view`, `school.lms.courses.create`, `school.lms.courses.publish`, `homework.view`, `homework.review`, `grades.enter` | Teacher-only employee topic logging if `school.lms.lesson_plans.manage` employee scope absent |
| Question Bank & Quizzes | `school.lms.questions.manage`, `school.lms.quizzes.create`, `school.lms.quizzes.publish` | `school.lms.questions.view_answers` redacted unless explicitly granted |
| Examinations | `school.exams.view`, `school.exams.schedules.view`, `school.exams.reports.view` | `/(roles)/exams` gated on `examinations.view` |
| Reports & Exports | `academics.reports`, `attendance.reports`, `school.lms.reports.view`, `school.lms.reports.export`, `reports.view` | `school.reports.view` (excluded -> `/api/v1/school/reports` would 403) |

## Real Backend API Routes Wired
- **Dashboard:** `GET /api/v1/mobile/dashboards/academic-coordinator` (`mobile-dashboards.service.ts:1521`)
- **Curriculum & Structure:** `GET /api/v1/school/academics/curriculum`, `/classes`, `/sections`, `/subjects`, `/teachers`, `/workload`, `/(leadership)/academics/*`
- **Timetables & Substitutions:** `GET /api/v1/school/timetables`, `GET /api/v1/school/timetables/[timetableId]`, `POST /generate`, `POST /publish` (`SUBMIT` | `APPROVE` | `PUBLISH` + hard-conflict guard), `GET /api/v1/school/timetables/publications/[publicationId]/pdf`, `GET /api/v1/school/timetables/daily`
- **Lesson Plans:** `GET /api/v1/school/lms/lesson-plans`, `POST /api/v1/school/lms/lesson-plans/[id]/review` (`APPROVE` | `REQUEST_CHANGES`)
- **Syllabus:** `GET /api/v1/school/lms/syllabus` (chapters, topics, `learningOutcome`, `completionSummary`)
- **LMS Resources:** `GET/POST /api/v1/school/lms/submissions` + `/grade`, `/homework`, `/courses` + `/publish`, `/materials` + `/stream`
- **Question Bank & Quizzes:** `GET /api/v1/school/lms/question-bank`, `GET /api/v1/school/lms/quizzes`, `POST /quizzes/[id]/publish`
- **Reports & Exports:** `/api/v1/school/academics/reports?report=class_strength&format=json|csv|xlsx`, `/lms/analytics`, `/lms/reports/export`, `/attendance/dashboard`, `/attendance/export`

## Backend-Absent Modules (`NOT_IN_EXISTING_BACKEND`, Not Fabricated)
Verified across `prisma/schema.prisma` and `apps/web/src/app/api/v1/school/`:
1. **Dedicated Remedial Classes Module:** zero Prisma models (`Remedial*`) or `/api/v1/school/*remedial*` endpoints exist; `progress.tsx` explicitly surfaces this gap honestly.
2. **Standalone Learning-Outcome Attainment Matrix:** only `SyllabusTopic.learningOutcome` + chapter progress + LMS analytics exist (shown inside Syllabus Detail Sheet).
3. **Academic Calendar Edit / Reschedule / Cancel:** only `GET` and `POST` create exist on `/api/v1/school/academics/calendar` (`PATCH`/`DELETE` absent).
