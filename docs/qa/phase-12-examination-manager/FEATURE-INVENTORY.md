# Phase 12 — Examination Manager feature inventory

## Discovery scope

Source discovery covered the Examination Manager website routes, their API routes and server services, the shared `@arclivo/examinations` package, Prisma examination models, controller permission registry, and native Android route/screens. Earlier Phase 4 and Phase 5 examination reports and the Phase 11 final report were reviewed for known platform and database-runtime limits.

| Surface                                 |  Discovered | Evidence                                                            |
| --------------------------------------- | ----------: | ------------------------------------------------------------------- |
| Website Examination Manager pages       |          32 | `apps/web/src/app/(portal)/portal/examinations/**/page.tsx`         |
| Examination API route handlers          |          37 | `apps/web/src/app/api/v1/school/examinations/**/route.ts`           |
| Android Examination Manager route files |          28 | `apps/mobile/app/(roles)/exams*.tsx`                                |
| Functional module families              |          20 | Grouped in the inventory below                                      |
| Individual buttons/actions              | Not counted | Dynamic action sets depend on role, feature grants and record state |

PWA is the installable responsive web application and uses the same 32 Next.js pages and 37 API handlers. It does not have a separate examination route tree. The separate PWA install/offline behavior was not exercised in a browser during this phase.

## Functional modules

| Module family                                           | Website / PWA discovery                                           | Android discovery                                            | Automated source coverage                                   |
| ------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| Dashboard and controller workspace                      | `/examinations`, `/examinations/controller`                       | `exams`, `exams-workspace`                                   | Dashboard rendering contract; mobile workspace screen tests |
| Session, term, type, settings and grading configuration | `terms`, `types`, `settings`, `grading-scales`                    | `exams-settings`, `exams-grading`                            | Term/type/scale validation tests                            |
| Examination creation and detail                         | `create`, `[examId]`                                              | `exams-create`, `exams-list`                                 | Synthetic service tests                                     |
| Schedule builder, validation and publication            | `schedules`, `schedules/builder`                                  | `exams-calendar`, `exams-timetable`                          | Schedule constraints and solver tests                       |
| Eligibility, registration and roll numbers              | `eligibility`                                                     | `exams-registration`                                         | Eligibility and roll-number tests                           |
| Rooms, seating and hall allocation                      | `halls`, `seating`                                                | `exams-halls`                                                | Seating capacity tests                                      |
| Invigilator duty                                        | `invigilators`                                                    | `exams-invigilators`                                         | Leave and overlapping-duty tests                            |
| Question bank, paper and online assessment workspace    | `controller` workspace; no separately named website page          | `exams-question-bank`, `exams-papers`, `exams-answer-sheets` | Paper design contracts; no authenticated runtime test       |
| Examination attendance                                  | `attendance`                                                      | `exams-attendance`                                           | API/service source discovered; runtime not exercised        |
| Admit cards                                             | `admit-cards`                                                     | `exams-admit-cards`                                          | QR and PDF buffer tests                                     |
| Marks entry, import and review                          | `marks-entry`, `marks-import`, `marks-review`                     | `exams-marks`, `exams-marks-import`, `exams-verification`    | Validation, CSV and locked-entry tests                      |
| Marks corrections and moderation                        | `corrections`                                                     | `exams-verification`                                         | Correction and grace-mark service tests                     |
| Result calculations and grading                         | `results`, `results/calculate`, `grading-scales`                  | `exams-results`, `exams-grading`                             | 55 named calculation scenarios plus new regression coverage |
| Result approval and publication                         | `results/approvals`, `results/publication`                        | `exams-results`                                              | Approval gate, schedule/cancel and privacy tests            |
| Report card templates and generation                    | `report-card-templates`, `report-card-builder`, `report-cards`    | `exams-report-cards`                                         | Template, PDF buffer and QR tests                           |
| Analytics and examination reports                       | `analytics`, `reports`                                            | `exams-analytics`, `exams-reports`                           | Dashboard and analytics contracts; no live-data comparison  |
| Rechecking and revaluation                              | `rechecking`                                                      | `exams-verification`                                         | Rechecking lifecycle source coverage                        |
| Supplementary examinations                              | `supplementary`                                                   | `exams-supplementary`                                        | Supplementary calculation and service coverage              |
| Student promotion recommendations                       | `promotions`                                                      | `exams-promotions`                                           | Recommendation/explicit execution test                      |
| Notices, notifications and profile/settings             | Controller workspace and portal shell                             | `exams-notices`, `exams-notifications`, `exams-more`         | Screen rendering only                                       |
| Teacher, student and parent exam views                  | Self-service pages and APIs in the teacher/student/parent portals | Role-specific student and leadership routes                  | Authorization and published-result privacy tests            |

## Shared backend and permissions

- PostgreSQL models include examination configuration, subjects, policies, schedule versions/slots, eligibility/candidates, rooms/seats, invigilator assignments, attendance, marks, grading scales, result versions, report-card templates and report cards.
- Main server modules are `exams-setup-schedule.service.ts`, `marks-results.service.ts`, `examinations-queries.service.ts`, `report-cards.service.ts`, `controller-workspace.service.ts` and `examinations-auth.ts`.
- Access is resolved through existing school permissions and role grants, including the Examination Controller role, teacher-assigned marks scopes, and own/linked student result scopes.
- API, service and native screen discovery does not prove live database or device behavior.
