# Phase 13 Website-to-Mobile Examination Feature Mapping

| Web Portal Route (`apps/web/src/app/(portal)/portal/examinations/*`) | Mobile Route (`apps/mobile/app/(roles)/exams*.tsx`) | Backend Endpoint | Status |
| --- | --- | --- | --- |
| `/portal/examinations` | `/(roles)/exams` | `/api/v1/school/examinations/controller` | Implemented |
| `/portal/examinations/controller` | `/(roles)/exams` + subtabs | `/api/v1/school/examinations/controller` | Implemented |
| `/portal/examinations/create` | `/(roles)/exams-create` | `/api/v1/school/examinations` | Implemented |
| `/portal/examinations/terms` & `types` | `/(roles)/exams-list` & `exams-create` | `/api/v1/school/examinations/terms`, `types` | Implemented |
| `/portal/examinations/schedules` & `builder` | `/(roles)/exams-timetable` & `exams-calendar` | `/api/v1/school/examinations/[id]/schedule` | Implemented |
| `/portal/examinations/eligibility` | `/(roles)/exams-registration` | `/api/v1/school/examinations/eligibility` | Implemented |
| `/portal/examinations/halls` & `seating` | `/(roles)/exams-halls` | `/api/v1/school/examinations/halls`, `generate-seating` | Implemented |
| `/portal/examinations/invigilators` | `/(roles)/exams-invigilators` | `/api/v1/school/examinations/invigilators`, `controller` | Implemented |
| `/portal/examinations/admit-cards` | `/(roles)/exams-admit-cards` | `/api/v1/school/examinations/[id]/generate-admit-cards` | Implemented |
| `/portal/examinations/attendance` | `/(roles)/exams-attendance` | `/api/v1/school/examinations/[id]/attendance`, `/api/v1/mobile/qr/verify` | Implemented |
| `/portal/examinations/marks-entry` | `/(roles)/exams-marks` | `/api/v1/school/examinations/[id]/marks/bulk` | Implemented |
| `/portal/examinations/marks-import` | `/(roles)/exams-marks-import` | `/api/v1/school/examinations/[id]/marks/import` | Implemented |
| `/portal/examinations/marks-review` & `corrections` | `/(roles)/exams-verification` | `/api/v1/school/examinations/[id]/marks/submit`, `corrections`, `grace-marks` | Implemented |
| `/portal/examinations/grading-scales` | `/(roles)/exams-grading` | `/api/v1/school/examinations/grading-scales` | Implemented |
| `/portal/examinations/results/*` | `/(roles)/exams-results` | `/results/calculate`, `/results/approve`, `/results/publish` | Implemented |
| `/portal/examinations/rechecking` | `/(roles)/exams-results` | `/api/v1/school/examinations/rechecking` | Implemented |
| `/portal/examinations/report-cards*` | `/(roles)/exams-report-cards` | `/api/v1/school/examinations/report-cards*` | Implemented |
| `/portal/examinations/analytics` & `reports` | `/(roles)/exams-analytics` & `exams-reports` | `/api/v1/school/examinations/analytics`, `reports` | Implemented |
| `/portal/examinations/supplementary` | `/(roles)/exams-supplementary` | `/api/v1/school/examinations/supplementary` | Implemented |
| `/portal/examinations/promotions` | `/(roles)/exams-promotions` | `/api/v1/school/examinations/promotions` | Implemented |
| `/portal/lms/question-bank` + Controller | `/(roles)/exams-question-bank` & `exams-papers` | `/api/v1/school/lms/question-bank`, `examinations/controller` | Implemented |
| Personal HR Self-Service | `/(roles)/exams-workspace` | `/api/v1/mobile/home` (`MyWorkspaceHubContent`) | Implemented |
| App Settings & Theme / EN-HI | `/(roles)/exams-settings` | `PreferencesStore` | Implemented |
