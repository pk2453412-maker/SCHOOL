# Phase 23 — Academic Coordinator Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 23 (Target Portal: Coordinator / Academic Coordinator — Website + PWA + Android App)  
**Discovery Basis:** `packages/permissions/src/registry/role-registry.ts` (`ACADEMIC_COORDINATOR`), `apps/web/src/features/navigation/erp-module-registry.ts`, `apps/web/src/features/dashboard-widgets/dashboard-presets.ts`, `apps/web/src/app/(portal)/portal/**`, `apps/web/src/server/mobile/mobile-dashboards.service.ts`, and `apps/mobile/app/(academic-coordinator)/**`.

---

## 1. Role Authority Summary (`ACADEMIC_COORDINATOR`)

Audit of `packages/permissions/src/registry/role-registry.ts` confirms `ACADEMIC_COORDINATOR` is a dedicated school-context role with **academic governance** permissions (without Principal/Owner executive result publishing, finance approval, or school billing/settings mutation):
- **Core Academic Planning:** `academic_sessions.*`, `classes.*`, `sections.*`, `subjects.*`, `curriculum.*`, `academics.view`, `academics.assign_teachers`, `academics.assign_class_teachers`, `academics.view_workload`, `academics.manage_calendar`, `academics.manage_classrooms`, `academics.reports`.
- **Timetabling & Substitutions:** `timetable.view`, `create`, `update`, `generate`, `validate`, `approve`, `publish`, `manage_overrides`, `manage_substitutions`, `timetable.export`.
- **LMS, Homework & Lesson Plan Approval:** `homework.*`, `study_materials.*`, `school.lms.view`, `school.lms.courses.*`, `school.lms.lesson_plans.manage`, `school.lms.lesson_plans.approve`, `school.lms.assignments.review/grade`, `school.lms.questions.manage`, `school.lms.quizzes.*`, `school.lms.progress.view`, `school.lms.reports.export`.
- **Attendance, Leave & Examinations (Review Only):** `attendance.view`, `mark`, `submit`, `correct`, `attendance.reports`; `leave.view`, `leave.view_assigned`, `leave.approve`; `examinations.view`, `marks.view`, `results.view`, `report_cards.view`, `school.exams.configure`, `school.exams.schedule`, `school.exams.marks.review`, `school.exams.results.review`, `school.exams.reports.view`.
- **Withheld Boundaries:** No `results.approve`, `school.exams.results.approve`, `results.publish`, `school.exams.results.publish`, `school.finance.*`, `school.update`, or `platform.*`.

---

## 2. Implemented Platform Modules

| Module / Capability | Website / PWA Surfaces (`apps/web`) | Android Surfaces (`apps/mobile`) | Backend / API Contracts |
| :--- | :--- | :--- | :--- |
| **Coordinator Dashboard** | `/portal/dashboard` (`ACADEMIC_COORDINATOR` widget preset), `/portal/academics` (`AcademicsOverviewPage` + `AcademicDashboard`) | `/(academic-coordinator)/index.tsx` (5 tabs: Home, Academics, Schedule, Progress, More) | `GET /api/v1/mobile/dashboards/academic-coordinator` (`getMobileAcademicCoordinatorDashboard`), `listTimetables` |
| **Classes, Sections, Subjects & Teacher Allocation** | `/portal/classes`, `/portal/sections`, `/portal/subjects`, `/portal/academics/teachers`, `/portal/academics/curriculum` | `/(academic-coordinator)/academics.tsx` -> `/(leadership)/academics/{sessions,classes,subjects,allocations,workload}` & Curriculum modal | `/api/v1/school/academics/{classes,sections,subjects,teachers,workload,curriculum}` |
| **Daily Schedule, Timetables & Substitutions** | `/portal/timetable`, `/portal/academics/timetables`, `/portal/academics/timetables/daily`, `/portal/academics/substitutes`, `/portal/academics/calendar` | `/(academic-coordinator)/schedule.tsx`, `/(academic-coordinator)/timetables.tsx`, `/(leadership)/academics/substitutes.tsx`, `/(leadership)/calendar.tsx` | `/api/v1/school/timetables/{daily,[timetableId],generate,publish,substitutes}` & `/publications/[publicationId]/pdf` |
| **Lesson Plans, Syllabus Progress & LMS** | `/portal/lms/{lesson-plans,syllabus,courses,homework,assignments,submissions,materials,question-bank,quizzes}` | `/(academic-coordinator)/lesson-plans.tsx`, `syllabus.tsx`, `lms-resources.tsx`, `question-bank.tsx`, `progress.tsx` | `/api/v1/school/lms/{lesson-plans,syllabus,submissions,homework,courses,materials,question-bank,quizzes,analytics}` |
| **Examinations & Review Queue** | `/portal/examinations/{schedules,marks-review,results,reports}` (`MarksReviewSection` + `ResultsSection`) | `/(leadership)/examinations/index.tsx` & `[id].tsx` | `/api/v1/school/examinations/**` (`marks-results.service.ts`) |
| **Attendance, Leave Approvals & Operational Reports** | `/portal/attendance`, `/portal/leave`, `/portal/academics/reports`, `/portal/lms/reports` | `/(academic-coordinator)/reports.tsx` + `/(academic-coordinator)/more.tsx` -> `/(leadership)/attendance`, `/(leadership)/approvals`, `/(leadership)/principal/tasks` (**added in Phase 23**) | `/api/v1/school/academics/reports`, `/api/v1/school/lms/reports/export`, `/api/v1/school/attendance/{dashboard,export}` |
| **Employee Self-Service & Workspace** | Staff self-service workspace | Conditional `/(employee)/{profile,attendance,leave,documents,tasks}` in `more.tsx` | `self-service.service.ts` |
