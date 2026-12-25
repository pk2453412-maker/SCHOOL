# Principal feature inventory

Generated from the checked-in role template, ERP navigation registry, route files and Principal mobile route files. This is a source inventory, not proof of authenticated runtime behavior.

- Role template: `PRINCIPAL` (Principal), 196 permission grants in the current registry.
- ERP navigation registry: 153 modules total; 102 pass the role and permission filter with an ACTIVE school and every registered subscription feature enabled; 51 are excluded by role/permission.
- Shared portal page files: 356. These include other school roles and dynamic routes; route-level authorization determines whether Principal may open them.
- School API route files: 636 under `apps/web/src/app/api/v1/school`; this is the school API surface and includes non-admin workflows.
- Android Principal tab screens: 8; additional Principal deep-link screens: 16. PWA uses the website portal and shared web manifest/service worker.
- Relevant existing and added automated test files: 4. These cover selected role, dashboard, route and metric contracts rather than every module workflow.

## Navigation modules eligible for Principal

The availability evaluation below deliberately enables all registered plan features to isolate role and permission eligibility. Runtime access can be narrower because of subscription, school status, branch/session context, or route-level policy.

| Group | Module key | Label | Route | Registry status |
| --- | --- | --- | --- | --- |
| workspace | `workspace.overview` | Overview | `/portal/dashboard` | AVAILABLE |
| workspace | `workspace.activity` | Activity | `/portal/activity` | AVAILABLE |
| workspace | `workspace.calendar` | Calendar | `/portal/calendar` | AVAILABLE |
| workspace | `workspace.notifications` | Notifications | `/portal/notifications` | AVAILABLE |
| workspace | `workspace.tasks` | My tasks | `/portal/tasks` | AVAILABLE |
| workspace | `workspace.setup` | Setup progress | `/portal/setup` | AVAILABLE |
| workspace | `workspace.search` | Global search | `/portal/search` | AVAILABLE |
| student_management | `students.directory` | Students | `/portal/students` | AVAILABLE |
| student_management | `students.admissions` | Admissions | `/portal/admissions` | AVAILABLE |
| student_management | `students.guardians` | Guardians | `/portal/guardians` | AVAILABLE |
| student_management | `students.promotion` | Promotions | `/portal/students/promotions` | AVAILABLE |
| student_management | `students.id_cards` | ID cards | `/portal/students/id-cards` | AVAILABLE |
| student_management | `students.certificates` | Certificates | `/portal/students/certificates` | AVAILABLE |
| student_management | `students.transfers` | Transfers & withdrawals | `/portal/students/transfers` | AVAILABLE |
| student_management | `students.reports` | Student reports | `/portal/students/reports` | AVAILABLE |
| human_resources | `hr.overview` | HR overview | `/portal/hr` | AVAILABLE |
| human_resources | `hr.teachers` | Teachers | `/portal/teachers` | AVAILABLE |
| human_resources | `hr.employees` | Employees | `/portal/employees` | AVAILABLE |
| human_resources | `hr.departments` | Departments | `/portal/hr/departments` | AVAILABLE |
| human_resources | `hr.designations` | Designations | `/portal/hr/designations` | AVAILABLE |
| human_resources | `hr.org_chart` | Organization chart | `/portal/hr/organization-chart` | AVAILABLE |
| human_resources | `hr.recruitment` | Recruitment | `/portal/hr/recruitment` | AVAILABLE |
| human_resources | `hr.performance` | Performance reviews | `/portal/hr/performance` | AVAILABLE |
| human_resources | `hr.reports` | HR reports | `/portal/hr/reports` | AVAILABLE |
| human_resources | `hr.staff_attendance` | Staff attendance | `/portal/staff-attendance` | AVAILABLE |
| human_resources | `hr.leave` | Leave management | `/portal/leave` | AVAILABLE |
| academic_management | `academics.sessions` | Academic sessions | `/portal/settings/academic-sessions` | AVAILABLE |
| academic_management | `academics.overview` | Academic workspace | `/portal/academics` | AVAILABLE |
| academic_management | `academics.classes` | Classes | `/portal/classes` | AVAILABLE |
| academic_management | `academics.sections` | Sections & allocation | `/portal/sections` | AVAILABLE |
| academic_management | `academics.subjects` | Subjects & groups | `/portal/subjects` | AVAILABLE |
| academic_management | `academics.curriculum` | Curriculum | `/portal/academics/curriculum` | AVAILABLE |
| academic_management | `academics.teachers` | Teacher assignments | `/portal/academics/teachers` | AVAILABLE |
| academic_management | `academics.classrooms` | Classrooms & labs | `/portal/academics/classrooms` | AVAILABLE |
| academic_management | `academics.timetable` | Timetables & solver | `/portal/timetable` | AVAILABLE |
| academic_management | `academics.daily_timetable` | Daily & substitutes | `/portal/academics/timetables/daily` | AVAILABLE |
| academic_management | `academics.calendar_internal` | Academic calendar | `/portal/academics/calendar` | AVAILABLE |
| academic_management | `academics.reports` | Academic reports | `/portal/academics/reports` | AVAILABLE |
| academic_management | `academics.homework` | Homework | `/portal/lms/homework` | AVAILABLE |
| academic_management | `academics.materials` | Learning materials | `/portal/lms/materials` | AVAILABLE |
| attendance | `attendance.students` | Student attendance | `/portal/attendance` | AVAILABLE |
| attendance | `attendance.teachers` | Teacher attendance | `/portal/teacher-attendance` | AVAILABLE |
| attendance | `attendance.employees` | Employee attendance | `/portal/employee-attendance` | AVAILABLE |
| attendance | `attendance.reports` | Attendance reports | `/portal/attendance-reports` | AVAILABLE |
| attendance | `attendance.corrections` | Corrections & finalization | `/portal/attendance/corrections` | AVAILABLE |
| attendance | `attendance.policies` | Shifts & attendance policies | `/portal/attendance/policies` | AVAILABLE |
| examinations | `exams.schedules` | Examinations & schedules | `/portal/examinations` | AVAILABLE |
| examinations | `exams.grading` | Grading scales | `/portal/examinations/grading-scales` | AVAILABLE |
| examinations | `exams.results` | Results & publication | `/portal/examinations/results` | AVAILABLE |
| examinations | `exams.report_cards` | Report cards | `/portal/examinations/report-cards` | AVAILABLE |
| examinations | `exams.seating_admit` | Halls, seating & admit cards | `/portal/examinations/seating` | AVAILABLE |
| examinations | `exams.promotions` | Supplementary & promotions | `/portal/examinations/promotions` | AVAILABLE |
| examinations | `exams.reports` | Analytics & reports | `/portal/examinations/analytics` | AVAILABLE |
| lms | `lms.overview` | LMS overview | `/portal/lms` | AVAILABLE |
| lms | `lms.classrooms` | Digital classrooms | `/portal/lms/classrooms` | AVAILABLE |
| lms | `lms.courses` | Courses & syllabus | `/portal/lms/courses` | AVAILABLE |
| lms | `lms.lessons` | Digital lessons | `/portal/lms/lessons` | AVAILABLE |
| lms | `lms.lesson_plans` | Lesson planning | `/portal/lms/lesson-plans` | AVAILABLE |
| lms | `lms.homework` | Homework & assignments | `/portal/lms/assignments` | AVAILABLE |
| lms | `lms.question_bank` | Question bank & quizzes | `/portal/lms/quizzes` | AVAILABLE |
| lms | `lms.discussions` | Classroom discussions | `/portal/lms/discussions` | AVAILABLE |
| lms | `lms.analytics` | Progress & analytics | `/portal/lms/analytics` | AVAILABLE |
| communication | `communication.hub` | Communication hub | `/portal/communication` | AVAILABLE |
| communication | `communication.inbox` | Unified inbox | `/portal/communication/inbox` | AVAILABLE |
| communication | `communication.campaigns` | Campaigns & broadcasts | `/portal/communication/campaigns` | AVAILABLE |
| communication | `communication.templates` | Templates library | `/portal/communication/templates` | AVAILABLE |
| communication | `communication.consent` | Consent & suppressions | `/portal/communication/consent` | AVAILABLE |
| communication | `communication.logs` | Delivery logs & audit | `/portal/communication/logs` | AVAILABLE |
| communication | `communication.budgets` | Budgets & usage | `/portal/communication/budgets` | AVAILABLE |
| communication | `communication.settings` | Channel & provider settings | `/portal/communication/settings` | AVAILABLE |
| communication | `communication.notices` | Public notices | `/portal/website/cms/notices` | AVAILABLE |
| communication | `communication.announcements` | Internal announcements | `/portal/announcements` | AVAILABLE |
| communication | `communication.messages` | Messages | `/portal/messages` | AVAILABLE |
| communication | `communication.notification_prefs` | Notification preferences | `/portal/settings/notifications` | AVAILABLE |
| automation | `automation.hub` | Automation overview | `/portal/automation` | AVAILABLE |
| automation | `automation.workflows` | Workflows | `/portal/automation/workflows` | AVAILABLE |
| automation | `automation.templates` | Template library | `/portal/automation/templates` | AVAILABLE |
| automation | `automation.approvals` | Workflow approvals | `/portal/automation/approvals` | AVAILABLE |
| automation | `automation.executions` | Executions & logs | `/portal/automation/executions` | AVAILABLE |
| automation | `automation.schedules` | Schedules & triggers | `/portal/automation/schedules` | AVAILABLE |
| automation | `automation.failed` | Failed & dead letters | `/portal/automation/failed` | AVAILABLE |
| automation | `automation.analytics` | Automation analytics | `/portal/automation/analytics` | AVAILABLE |
| automation | `automation.settings` | Automation governance | `/portal/automation/settings` | AVAILABLE |
| analytics_bi | `analytics.hub` | Analytics hub | `/portal/analytics` | AVAILABLE |
| analytics_bi | `analytics.dashboards` | Custom dashboards | `/portal/analytics/dashboards` | AVAILABLE |
| analytics_bi | `analytics.insights` | Operational insights | `/portal/analytics/insights` | AVAILABLE |
| analytics_bi | `analytics.targets` | KPI targets | `/portal/analytics/targets` | AVAILABLE |
| analytics_bi | `reports.center` | Reports center | `/portal/reports` | AVAILABLE |
| analytics_bi | `reports.templates` | Report templates (100) | `/portal/reports/templates` | AVAILABLE |
| analytics_bi | `reports.builder` | Report builder | `/portal/reports/builder/new` | AVAILABLE |
| analytics_bi | `reports.exports` | Export & schedules | `/portal/reports/exports` | AVAILABLE |
| website | `website.cms` | CMS | `/portal/website/cms` | AVAILABLE |
| website | `website.analytics` | Analytics | `/portal/website/analytics` | AVAILABLE |
| website | `website.versions` | Publication & versions | `/portal/website/versions` | AVAILABLE |
| administration | `admin.branches` | Branches | `/portal/settings/branches` | AVAILABLE |
| administration | `admin.audit_logs` | Audit logs | `/portal/activity` | AVAILABLE |
| business_services | `services.help_center` | Help center | `/help` | AVAILABLE |
| settings | `settings.school` | School profile | `/portal/settings/school` | AVAILABLE |
| settings | `settings.branding` | Branding | `/portal/settings/branding` | AVAILABLE |
| settings | `settings.general` | Regional settings | `/portal/settings/general` | AVAILABLE |
| settings | `settings.preferences` | Account & workspace | `/portal/settings/preferences` | AVAILABLE |
| settings | `settings.security` | Security | `/portal/settings/security` | AVAILABLE |

## Registry entries excluded for this role

- `workspace.teacher` — This module is not available to the active role.
- `students.import` — Missing required role permission for this module.
- `students.exports` — Missing required role permission for this module.
- `students.settings` — Missing required role permission for this module.
- `hr.onboarding` — Missing required role permission for this module.
- `hr.contracts` — Missing required role permission for this module.
- `hr.salary_structures` — Missing required role permission for this module.
- `hr.compensation` — Missing required role permission for this module.
- `hr.training` — Missing required role permission for this module.
- `hr.promotions` — Missing required role permission for this module.
- `hr.transfers` — Missing required role permission for this module.
- `hr.separation` — Missing required role permission for this module.
- `hr.id_cards` — Missing required role permission for this module.
- `hr.certificates` — Missing required role permission for this module.
- `hr.import` — Missing required role permission for this module.
- `hr.exports` — Missing required role permission for this module.
- `hr.settings` — Missing required role permission for this module.
- `hr.payroll` — Missing required role permission for this module.
- `hr.payroll.process` — Missing required role permission for this module.
- `hr.payroll.payslips` — Missing required role permission for this module.
- `finance.overview` — Missing required role permission for this module.
- `finance.fee_structure` — Missing required role permission for this module.
- `finance.fee_collection` — Missing required role permission for this module.
- `finance.outstanding` — Missing required role permission for this module.
- `finance.discounts` — Missing required role permission for this module.
- `finance.expenses` — Missing required role permission for this module.
- `finance.income` — Missing required role permission for this module.
- `finance.accounts` — Missing required role permission for this module.
- `finance.reconciliation` — Missing required role permission for this module.
- `finance.reports` — Missing required role permission for this module.
- `exams.marks` — Missing required role permission for this module.
- `operations.dashboard` — Missing required role permission for this module.
- `operations.library` — Missing required role permission for this module.
- `operations.transport` — Missing required role permission for this module.
- `operations.hostel` — Missing required role permission for this module.
- `operations.inventory` — Missing required role permission for this module.
- `operations.assets` — Missing required role permission for this module.
- `operations.visitors` — Missing required role permission for this module.
- `operations.procurement` — Missing required role permission for this module.
- `website.overview` — Missing required role permission for this module.
- `website.builder` — Missing required role permission for this module.
- `website.pages` — Missing required role permission for this module.
- `website.media` — Missing required role permission for this module.
- `website.seo` — Missing required role permission for this module.
- `website.domains` — Missing required role permission for this module.
- `admin.users` — Missing required role permission for this module.
- `admin.roles` — Missing required role permission for this module.
- `admin.permissions` — Missing required role permission for this module.
- `services.subscription` — Missing required role permission for this module.
- `services.support` — Missing required role permission for this module.
- `settings.mobile` — Missing required role permission for this module.

## Android Principal tab screens

- `apps/mobile/app/(principal)/academics.tsx`
- `apps/mobile/app/(principal)/approvals.tsx`
- `apps/mobile/app/(principal)/index.tsx`
- `apps/mobile/app/(principal)/more.tsx`
- `apps/mobile/app/(principal)/people.tsx`
- `apps/mobile/app/(principal)/portal-pages.tsx`
- `apps/mobile/app/(principal)/reports.tsx`
- `apps/mobile/app/(principal)/syllabus.tsx`

- Layout: `apps/mobile/app/(principal)/_layout.tsx` (five tabs: Home, Students, Approvals, Reports, More; capability-filtered tabs may be hidden).

## Additional Principal mobile deep-link screens

- `apps/mobile/app/(leadership)/principal/academics-extended.tsx`
- `apps/mobile/app/(leadership)/principal/analytics.tsx`
- `apps/mobile/app/(leadership)/principal/attendance-ops.tsx`
- `apps/mobile/app/(leadership)/principal/automation.tsx`
- `apps/mobile/app/(leadership)/principal/communication.tsx`
- `apps/mobile/app/(leadership)/principal/exams-center.tsx`
- `apps/mobile/app/(leadership)/principal/hr-org.tsx`
- `apps/mobile/app/(leadership)/principal/hr-performance.tsx`
- `apps/mobile/app/(leadership)/principal/hr-teachers.tsx`
- `apps/mobile/app/(leadership)/principal/lms.tsx`
- `apps/mobile/app/(leadership)/principal/school-settings.tsx`
- `apps/mobile/app/(leadership)/principal/setup.tsx`
- `apps/mobile/app/(leadership)/principal/student-reports.tsx`
- `apps/mobile/app/(leadership)/principal/tasks.tsx`
- `apps/mobile/app/(leadership)/principal/transfers.tsx`
- `apps/mobile/app/(leadership)/principal/website-cms.tsx`

## Existing and added automated tests

- `apps/mobile/tests/mobile-rbac-navigation-cache.test.ts`
- `apps/mobile/tests/phase06-principal.test.tsx`
- `apps/mobile/tests/principal-native-parity.test.tsx`
- `tests/qa/principal-dashboard-metrics.test.ts`

## Shared portal page route file inventory

Each entry is a page file under the portal route tree. Dynamic segments remain bracketed. The list is intentionally not labeled as Principal-only because it also contains teacher, student, parent, and other school workspaces.

- `/portal/[module]` — `apps/web/src/app/(portal)/portal/[module]/page.tsx`
- `/portal/academics/calendar` — `apps/web/src/app/(portal)/portal/academics/calendar/page.tsx`
- `/portal/academics/classes/[classId]` — `apps/web/src/app/(portal)/portal/academics/classes/[classId]/page.tsx`
- `/portal/academics/classrooms` — `apps/web/src/app/(portal)/portal/academics/classrooms/page.tsx`
- `/portal/academics/curriculum` — `apps/web/src/app/(portal)/portal/academics/curriculum/page.tsx`
- `/portal/academics/import` — `apps/web/src/app/(portal)/portal/academics/import/page.tsx`
- `/portal/academics` — `apps/web/src/app/(portal)/portal/academics/page.tsx`
- `/portal/academics/reports` — `apps/web/src/app/(portal)/portal/academics/reports/page.tsx`
- `/portal/academics/substitutes` — `apps/web/src/app/(portal)/portal/academics/substitutes/page.tsx`
- `/portal/academics/teachers` — `apps/web/src/app/(portal)/portal/academics/teachers/page.tsx`
- `/portal/academics/timetables/[timetableId]` — `apps/web/src/app/(portal)/portal/academics/timetables/[timetableId]/page.tsx`
- `/portal/academics/timetables/daily` — `apps/web/src/app/(portal)/portal/academics/timetables/daily/page.tsx`
- `/portal/academics/timetables` — `apps/web/src/app/(portal)/portal/academics/timetables/page.tsx`
- `/portal/accounts` — `apps/web/src/app/(portal)/portal/accounts/page.tsx`
- `/portal/activity` — `apps/web/src/app/(portal)/portal/activity/page.tsx`
- `/portal/admissions/applications/[id]` — `apps/web/src/app/(portal)/portal/admissions/applications/[id]/page.tsx`
- `/portal/admissions/applications` — `apps/web/src/app/(portal)/portal/admissions/applications/page.tsx`
- `/portal/admissions/enquiries` — `apps/web/src/app/(portal)/portal/admissions/enquiries/page.tsx`
- `/portal/admissions/history` — `apps/web/src/app/(portal)/portal/admissions/history/page.tsx`
- `/portal/admissions/new` — `apps/web/src/app/(portal)/portal/admissions/new/page.tsx`
- `/portal/admissions` — `apps/web/src/app/(portal)/portal/admissions/page.tsx`
- `/portal/analytics/academics` — `apps/web/src/app/(portal)/portal/analytics/academics/page.tsx`
- `/portal/analytics/admissions` — `apps/web/src/app/(portal)/portal/analytics/admissions/page.tsx`
- `/portal/analytics/attendance` — `apps/web/src/app/(portal)/portal/analytics/attendance/page.tsx`
- `/portal/analytics/automation` — `apps/web/src/app/(portal)/portal/analytics/automation/page.tsx`
- `/portal/analytics/branches` — `apps/web/src/app/(portal)/portal/analytics/branches/page.tsx`
- `/portal/analytics/communication` — `apps/web/src/app/(portal)/portal/analytics/communication/page.tsx`
- `/portal/analytics/dashboards/[dashboardId]/builder` — `apps/web/src/app/(portal)/portal/analytics/dashboards/[dashboardId]/builder/page.tsx`
- `/portal/analytics/dashboards/[dashboardId]` — `apps/web/src/app/(portal)/portal/analytics/dashboards/[dashboardId]/page.tsx`
- `/portal/analytics/dashboards/new` — `apps/web/src/app/(portal)/portal/analytics/dashboards/new/page.tsx`
- `/portal/analytics/dashboards` — `apps/web/src/app/(portal)/portal/analytics/dashboards/page.tsx`
- `/portal/analytics/finance` — `apps/web/src/app/(portal)/portal/analytics/finance/page.tsx`
- `/portal/analytics/insights` — `apps/web/src/app/(portal)/portal/analytics/insights/page.tsx`
- `/portal/analytics/lms` — `apps/web/src/app/(portal)/portal/analytics/lms/page.tsx`
- `/portal/analytics/operations` — `apps/web/src/app/(portal)/portal/analytics/operations/page.tsx`
- `/portal/analytics` — `apps/web/src/app/(portal)/portal/analytics/page.tsx`
- `/portal/analytics/payroll` — `apps/web/src/app/(portal)/portal/analytics/payroll/page.tsx`
- `/portal/analytics/students` — `apps/web/src/app/(portal)/portal/analytics/students/page.tsx`
- `/portal/analytics/targets` — `apps/web/src/app/(portal)/portal/analytics/targets/page.tsx`
- `/portal/announcements` — `apps/web/src/app/(portal)/portal/announcements/page.tsx`
- `/portal/assets` — `apps/web/src/app/(portal)/portal/assets/page.tsx`
- `/portal/attendance-reports` — `apps/web/src/app/(portal)/portal/attendance-reports/page.tsx`
- `/portal/attendance/corrections` — `apps/web/src/app/(portal)/portal/attendance/corrections/page.tsx`
- `/portal/attendance/employees` — `apps/web/src/app/(portal)/portal/attendance/employees/page.tsx`
- `/portal/attendance/import` — `apps/web/src/app/(portal)/portal/attendance/import/page.tsx`
- `/portal/attendance` — `apps/web/src/app/(portal)/portal/attendance/page.tsx`
- `/portal/attendance/periods` — `apps/web/src/app/(portal)/portal/attendance/periods/page.tsx`
- `/portal/attendance/policies` — `apps/web/src/app/(portal)/portal/attendance/policies/page.tsx`
- `/portal/attendance/reports` — `apps/web/src/app/(portal)/portal/attendance/reports/page.tsx`
- `/portal/attendance/students/mark` — `apps/web/src/app/(portal)/portal/attendance/students/mark/page.tsx`
- `/portal/automation/analytics` — `apps/web/src/app/(portal)/portal/automation/analytics/page.tsx`
- `/portal/automation/approvals` — `apps/web/src/app/(portal)/portal/automation/approvals/page.tsx`
- `/portal/automation/builder/[workflowId]` — `apps/web/src/app/(portal)/portal/automation/builder/[workflowId]/page.tsx`
- `/portal/automation/executions/[executionId]` — `apps/web/src/app/(portal)/portal/automation/executions/[executionId]/page.tsx`
- `/portal/automation/executions` — `apps/web/src/app/(portal)/portal/automation/executions/page.tsx`
- `/portal/automation/failed` — `apps/web/src/app/(portal)/portal/automation/failed/page.tsx`
- `/portal/automation` — `apps/web/src/app/(portal)/portal/automation/page.tsx`
- `/portal/automation/schedules` — `apps/web/src/app/(portal)/portal/automation/schedules/page.tsx`
- `/portal/automation/settings` — `apps/web/src/app/(portal)/portal/automation/settings/page.tsx`
- `/portal/automation/templates` — `apps/web/src/app/(portal)/portal/automation/templates/page.tsx`
- `/portal/automation/triggers` — `apps/web/src/app/(portal)/portal/automation/triggers/page.tsx`
- `/portal/automation/usage` — `apps/web/src/app/(portal)/portal/automation/usage/page.tsx`
- `/portal/automation/variables` — `apps/web/src/app/(portal)/portal/automation/variables/page.tsx`
- `/portal/automation/workflows/new` — `apps/web/src/app/(portal)/portal/automation/workflows/new/page.tsx`
- `/portal/automation/workflows` — `apps/web/src/app/(portal)/portal/automation/workflows/page.tsx`
- `/portal/billing` — `apps/web/src/app/(portal)/portal/billing/page.tsx`
- `/portal/calendar` — `apps/web/src/app/(portal)/portal/calendar/page.tsx`
- `/portal/certificates` — `apps/web/src/app/(portal)/portal/certificates/page.tsx`
- `/portal/classes` — `apps/web/src/app/(portal)/portal/classes/page.tsx`
- `/portal/communication/budgets` — `apps/web/src/app/(portal)/portal/communication/budgets/page.tsx`
- `/portal/communication/campaigns` — `apps/web/src/app/(portal)/portal/communication/campaigns/page.tsx`
- `/portal/communication/consent` — `apps/web/src/app/(portal)/portal/communication/consent/page.tsx`
- `/portal/communication/inbox` — `apps/web/src/app/(portal)/portal/communication/inbox/page.tsx`
- `/portal/communication/logs` — `apps/web/src/app/(portal)/portal/communication/logs/page.tsx`
- `/portal/communication` — `apps/web/src/app/(portal)/portal/communication/page.tsx`
- `/portal/communication/settings` — `apps/web/src/app/(portal)/portal/communication/settings/page.tsx`
- `/portal/communication/templates` — `apps/web/src/app/(portal)/portal/communication/templates/page.tsx`
- `/portal/dashboard` — `apps/web/src/app/(portal)/portal/dashboard/page.tsx`
- `/portal/departments` — `apps/web/src/app/(portal)/portal/departments/page.tsx`
- `/portal/designations` — `apps/web/src/app/(portal)/portal/designations/page.tsx`
- `/portal/discounts` — `apps/web/src/app/(portal)/portal/discounts/page.tsx`
- `/portal/employee-attendance` — `apps/web/src/app/(portal)/portal/employee-attendance/page.tsx`
- `/portal/employees/[employeeId]` — `apps/web/src/app/(portal)/portal/employees/[employeeId]/page.tsx`
- `/portal/employees/new` — `apps/web/src/app/(portal)/portal/employees/new/page.tsx`
- `/portal/employees` — `apps/web/src/app/(portal)/portal/employees/page.tsx`
- `/portal/exam-reports` — `apps/web/src/app/(portal)/portal/exam-reports/page.tsx`
- `/portal/examinations/[examId]` — `apps/web/src/app/(portal)/portal/examinations/[examId]/page.tsx`
- `/portal/examinations/admit-cards` — `apps/web/src/app/(portal)/portal/examinations/admit-cards/page.tsx`
- `/portal/examinations/analytics` — `apps/web/src/app/(portal)/portal/examinations/analytics/page.tsx`
- `/portal/examinations/attendance` — `apps/web/src/app/(portal)/portal/examinations/attendance/page.tsx`
- `/portal/examinations/controller` — `apps/web/src/app/(portal)/portal/examinations/controller/page.tsx`
- `/portal/examinations/corrections` — `apps/web/src/app/(portal)/portal/examinations/corrections/page.tsx`
- `/portal/examinations/create` — `apps/web/src/app/(portal)/portal/examinations/create/page.tsx`
- `/portal/examinations/eligibility` — `apps/web/src/app/(portal)/portal/examinations/eligibility/page.tsx`
- `/portal/examinations/grading-scales` — `apps/web/src/app/(portal)/portal/examinations/grading-scales/page.tsx`
- `/portal/examinations/halls` — `apps/web/src/app/(portal)/portal/examinations/halls/page.tsx`
- `/portal/examinations/invigilators` — `apps/web/src/app/(portal)/portal/examinations/invigilators/page.tsx`
- `/portal/examinations/marks-entry` — `apps/web/src/app/(portal)/portal/examinations/marks-entry/page.tsx`
- `/portal/examinations/marks-import` — `apps/web/src/app/(portal)/portal/examinations/marks-import/page.tsx`
- `/portal/examinations/marks-review` — `apps/web/src/app/(portal)/portal/examinations/marks-review/page.tsx`
- `/portal/examinations` — `apps/web/src/app/(portal)/portal/examinations/page.tsx`
- `/portal/examinations/promotions` — `apps/web/src/app/(portal)/portal/examinations/promotions/page.tsx`
- `/portal/examinations/rechecking` — `apps/web/src/app/(portal)/portal/examinations/rechecking/page.tsx`
- `/portal/examinations/report-card-builder` — `apps/web/src/app/(portal)/portal/examinations/report-card-builder/page.tsx`
- `/portal/examinations/report-card-templates` — `apps/web/src/app/(portal)/portal/examinations/report-card-templates/page.tsx`
- `/portal/examinations/report-cards` — `apps/web/src/app/(portal)/portal/examinations/report-cards/page.tsx`
- `/portal/examinations/reports` — `apps/web/src/app/(portal)/portal/examinations/reports/page.tsx`
- `/portal/examinations/results/approvals` — `apps/web/src/app/(portal)/portal/examinations/results/approvals/page.tsx`
- `/portal/examinations/results/calculate` — `apps/web/src/app/(portal)/portal/examinations/results/calculate/page.tsx`
- `/portal/examinations/results` — `apps/web/src/app/(portal)/portal/examinations/results/page.tsx`
- `/portal/examinations/results/publication` — `apps/web/src/app/(portal)/portal/examinations/results/publication/page.tsx`
- `/portal/examinations/schedules/builder` — `apps/web/src/app/(portal)/portal/examinations/schedules/builder/page.tsx`
- `/portal/examinations/schedules` — `apps/web/src/app/(portal)/portal/examinations/schedules/page.tsx`
- `/portal/examinations/seating` — `apps/web/src/app/(portal)/portal/examinations/seating/page.tsx`
- `/portal/examinations/settings` — `apps/web/src/app/(portal)/portal/examinations/settings/page.tsx`
- `/portal/examinations/supplementary` — `apps/web/src/app/(portal)/portal/examinations/supplementary/page.tsx`
- `/portal/examinations/terms` — `apps/web/src/app/(portal)/portal/examinations/terms/page.tsx`
- `/portal/examinations/types` — `apps/web/src/app/(portal)/portal/examinations/types/page.tsx`
- `/portal/expenses` — `apps/web/src/app/(portal)/portal/expenses/page.tsx`
- `/portal/fee-collection` — `apps/web/src/app/(portal)/portal/fee-collection/page.tsx`
- `/portal/fee-structure` — `apps/web/src/app/(portal)/portal/fee-structure/page.tsx`
- `/portal/finance/accounting/chart-of-accounts` — `apps/web/src/app/(portal)/portal/finance/accounting/chart-of-accounts/page.tsx`
- `/portal/finance/accounting/financial-years` — `apps/web/src/app/(portal)/portal/finance/accounting/financial-years/page.tsx`
- `/portal/finance/accounting/journals` — `apps/web/src/app/(portal)/portal/finance/accounting/journals/page.tsx`
- `/portal/finance/accounting/ledger` — `apps/web/src/app/(portal)/portal/finance/accounting/ledger/page.tsx`
- `/portal/finance/accounting` — `apps/web/src/app/(portal)/portal/finance/accounting/page.tsx`
- `/portal/finance/accounting/period-closing` — `apps/web/src/app/(portal)/portal/finance/accounting/period-closing/page.tsx`
- `/portal/finance/accounting/trial-balance` — `apps/web/src/app/(portal)/portal/finance/accounting/trial-balance/page.tsx`
- `/portal/finance/bankbook` — `apps/web/src/app/(portal)/portal/finance/bankbook/page.tsx`
- `/portal/finance/budgets` — `apps/web/src/app/(portal)/portal/finance/budgets/page.tsx`
- `/portal/finance/cashbook` — `apps/web/src/app/(portal)/portal/finance/cashbook/page.tsx`
- `/portal/finance/expenses` — `apps/web/src/app/(portal)/portal/finance/expenses/page.tsx`
- `/portal/finance/fees/assignments` — `apps/web/src/app/(portal)/portal/finance/fees/assignments/page.tsx`
- `/portal/finance/fees/categories` — `apps/web/src/app/(portal)/portal/finance/fees/categories/page.tsx`
- `/portal/finance/fees/collect` — `apps/web/src/app/(portal)/portal/finance/fees/collect/page.tsx`
- `/portal/finance/fees/discounts` — `apps/web/src/app/(portal)/portal/finance/fees/discounts/page.tsx`
- `/portal/finance/fees/installments` — `apps/web/src/app/(portal)/portal/finance/fees/installments/page.tsx`
- `/portal/finance/fees/invoices` — `apps/web/src/app/(portal)/portal/finance/fees/invoices/page.tsx`
- `/portal/finance/fees/outstanding` — `apps/web/src/app/(portal)/portal/finance/fees/outstanding/page.tsx`
- `/portal/finance/fees` — `apps/web/src/app/(portal)/portal/finance/fees/page.tsx`
- `/portal/finance/fees/receipts` — `apps/web/src/app/(portal)/portal/finance/fees/receipts/page.tsx`
- `/portal/finance/fees/refunds` — `apps/web/src/app/(portal)/portal/finance/fees/refunds/page.tsx`
- `/portal/finance/fees/reminders` — `apps/web/src/app/(portal)/portal/finance/fees/reminders/page.tsx`
- `/portal/finance/fees/scholarships` — `apps/web/src/app/(portal)/portal/finance/fees/scholarships/page.tsx`
- `/portal/finance/fees/structures` — `apps/web/src/app/(portal)/portal/finance/fees/structures/page.tsx`
- `/portal/finance/income` — `apps/web/src/app/(portal)/portal/finance/income/page.tsx`
- `/portal/finance` — `apps/web/src/app/(portal)/portal/finance/page.tsx`
- `/portal/finance/payables` — `apps/web/src/app/(portal)/portal/finance/payables/page.tsx`
- `/portal/finance/reconciliation` — `apps/web/src/app/(portal)/portal/finance/reconciliation/page.tsx`
- `/portal/finance/reports` — `apps/web/src/app/(portal)/portal/finance/reports/page.tsx`
- `/portal/finance/settings` — `apps/web/src/app/(portal)/portal/finance/settings/page.tsx`
- `/portal/finance/vendors` — `apps/web/src/app/(portal)/portal/finance/vendors/page.tsx`
- `/portal/financial-reports` — `apps/web/src/app/(portal)/portal/financial-reports/page.tsx`
- `/portal/front-office` — `apps/web/src/app/(portal)/portal/front-office/page.tsx`
- `/portal/grading` — `apps/web/src/app/(portal)/portal/grading/page.tsx`
- `/portal/guardians/[guardianId]` — `apps/web/src/app/(portal)/portal/guardians/[guardianId]/page.tsx`
- `/portal/guardians` — `apps/web/src/app/(portal)/portal/guardians/page.tsx`
- `/portal/homework` — `apps/web/src/app/(portal)/portal/homework/page.tsx`
- `/portal/hostel/attendance` — `apps/web/src/app/(portal)/portal/hostel/attendance/page.tsx`
- `/portal/hostel/gate-passes` — `apps/web/src/app/(portal)/portal/hostel/gate-passes/page.tsx`
- `/portal/hostel/hostels` — `apps/web/src/app/(portal)/portal/hostel/hostels/page.tsx`
- `/portal/hostel/leave` — `apps/web/src/app/(portal)/portal/hostel/leave/page.tsx`
- `/portal/hostel` — `apps/web/src/app/(portal)/portal/hostel/page.tsx`
- `/portal/hostel/residents` — `apps/web/src/app/(portal)/portal/hostel/residents/page.tsx`
- `/portal/hostel/rooms` — `apps/web/src/app/(portal)/portal/hostel/rooms/page.tsx`
- `/portal/hr/certificates` — `apps/web/src/app/(portal)/portal/hr/certificates/page.tsx`
- `/portal/hr/compensation` — `apps/web/src/app/(portal)/portal/hr/compensation/page.tsx`
- `/portal/hr/contracts` — `apps/web/src/app/(portal)/portal/hr/contracts/page.tsx`
- `/portal/hr/departments` — `apps/web/src/app/(portal)/portal/hr/departments/page.tsx`
- `/portal/hr/designations` — `apps/web/src/app/(portal)/portal/hr/designations/page.tsx`
- `/portal/hr/exports` — `apps/web/src/app/(portal)/portal/hr/exports/page.tsx`
- `/portal/hr/id-cards` — `apps/web/src/app/(portal)/portal/hr/id-cards/page.tsx`
- `/portal/hr/import` — `apps/web/src/app/(portal)/portal/hr/import/page.tsx`
- `/portal/hr/onboarding` — `apps/web/src/app/(portal)/portal/hr/onboarding/page.tsx`
- `/portal/hr/organization-chart` — `apps/web/src/app/(portal)/portal/hr/organization-chart/page.tsx`
- `/portal/hr` — `apps/web/src/app/(portal)/portal/hr/page.tsx`
- `/portal/hr/performance` — `apps/web/src/app/(portal)/portal/hr/performance/page.tsx`
- `/portal/hr/promotions` — `apps/web/src/app/(portal)/portal/hr/promotions/page.tsx`
- `/portal/hr/recruitment` — `apps/web/src/app/(portal)/portal/hr/recruitment/page.tsx`
- `/portal/hr/reports` — `apps/web/src/app/(portal)/portal/hr/reports/page.tsx`
- `/portal/hr/salary-structures` — `apps/web/src/app/(portal)/portal/hr/salary-structures/page.tsx`
- `/portal/hr/separation` — `apps/web/src/app/(portal)/portal/hr/separation/page.tsx`
- `/portal/hr/settings` — `apps/web/src/app/(portal)/portal/hr/settings/page.tsx`
- `/portal/hr/training` — `apps/web/src/app/(portal)/portal/hr/training/page.tsx`
- `/portal/hr/transfers` — `apps/web/src/app/(portal)/portal/hr/transfers/page.tsx`
- `/portal/id-cards` — `apps/web/src/app/(portal)/portal/id-cards/page.tsx`
- `/portal/income` — `apps/web/src/app/(portal)/portal/income/page.tsx`
- `/portal/inventory/expiry` — `apps/web/src/app/(portal)/portal/inventory/expiry/page.tsx`
- `/portal/inventory/issues` — `apps/web/src/app/(portal)/portal/inventory/issues/page.tsx`
- `/portal/inventory/items` — `apps/web/src/app/(portal)/portal/inventory/items/page.tsx`
- `/portal/inventory` — `apps/web/src/app/(portal)/portal/inventory/page.tsx`
- `/portal/inventory/stock` — `apps/web/src/app/(portal)/portal/inventory/stock/page.tsx`
- `/portal/inventory/stocktakes` — `apps/web/src/app/(portal)/portal/inventory/stocktakes/page.tsx`
- `/portal/inventory/transfers` — `apps/web/src/app/(portal)/portal/inventory/transfers/page.tsx`
- `/portal/inventory/warehouses` — `apps/web/src/app/(portal)/portal/inventory/warehouses/page.tsx`
- `/portal/inventory/workspace` — `apps/web/src/app/(portal)/portal/inventory/workspace/page.tsx`
- `/portal/learning-materials` — `apps/web/src/app/(portal)/portal/learning-materials/page.tsx`
- `/portal/leave/apply` — `apps/web/src/app/(portal)/portal/leave/apply/page.tsx`
- `/portal/leave` — `apps/web/src/app/(portal)/portal/leave/page.tsx`
- `/portal/library/acquisition` — `apps/web/src/app/(portal)/portal/library/acquisition/page.tsx`
- `/portal/library/barcodes` — `apps/web/src/app/(portal)/portal/library/barcodes/page.tsx`
- `/portal/library/catalog/[titleId]` — `apps/web/src/app/(portal)/portal/library/catalog/[titleId]/page.tsx`
- `/portal/library/catalog` — `apps/web/src/app/(portal)/portal/library/catalog/page.tsx`
- `/portal/library/categories` — `apps/web/src/app/(portal)/portal/library/categories/page.tsx`
- `/portal/library/copies` — `apps/web/src/app/(portal)/portal/library/copies/page.tsx`
- `/portal/library/fines` — `apps/web/src/app/(portal)/portal/library/fines/page.tsx`
- `/portal/library/issue` — `apps/web/src/app/(portal)/portal/library/issue/page.tsx`
- `/portal/library/locations` — `apps/web/src/app/(portal)/portal/library/locations/page.tsx`
- `/portal/library/lost-damaged` — `apps/web/src/app/(portal)/portal/library/lost-damaged/page.tsx`
- `/portal/library/members` — `apps/web/src/app/(portal)/portal/library/members/page.tsx`
- `/portal/library/overdue` — `apps/web/src/app/(portal)/portal/library/overdue/page.tsx`
- `/portal/library` — `apps/web/src/app/(portal)/portal/library/page.tsx`
- `/portal/library/policies` — `apps/web/src/app/(portal)/portal/library/policies/page.tsx`
- `/portal/library/reports` — `apps/web/src/app/(portal)/portal/library/reports/page.tsx`
- `/portal/library/reservations` — `apps/web/src/app/(portal)/portal/library/reservations/page.tsx`
- `/portal/library/stock-verification` — `apps/web/src/app/(portal)/portal/library/stock-verification/page.tsx`
- `/portal/lms/analytics` — `apps/web/src/app/(portal)/portal/lms/analytics/page.tsx`
- `/portal/lms/assignments/[id]` — `apps/web/src/app/(portal)/portal/lms/assignments/[id]/page.tsx`
- `/portal/lms/assignments` — `apps/web/src/app/(portal)/portal/lms/assignments/page.tsx`
- `/portal/lms/calendar` — `apps/web/src/app/(portal)/portal/lms/calendar/page.tsx`
- `/portal/lms/classrooms` — `apps/web/src/app/(portal)/portal/lms/classrooms/page.tsx`
- `/portal/lms/courses/[id]` — `apps/web/src/app/(portal)/portal/lms/courses/[id]/page.tsx`
- `/portal/lms/courses` — `apps/web/src/app/(portal)/portal/lms/courses/page.tsx`
- `/portal/lms/discussions` — `apps/web/src/app/(portal)/portal/lms/discussions/page.tsx`
- `/portal/lms/grading` — `apps/web/src/app/(portal)/portal/lms/grading/page.tsx`
- `/portal/lms/homework` — `apps/web/src/app/(portal)/portal/lms/homework/page.tsx`
- `/portal/lms/lesson-plans` — `apps/web/src/app/(portal)/portal/lms/lesson-plans/page.tsx`
- `/portal/lms/lessons/[id]` — `apps/web/src/app/(portal)/portal/lms/lessons/[id]/page.tsx`
- `/portal/lms/lessons` — `apps/web/src/app/(portal)/portal/lms/lessons/page.tsx`
- `/portal/lms/materials` — `apps/web/src/app/(portal)/portal/lms/materials/page.tsx`
- `/portal/lms` — `apps/web/src/app/(portal)/portal/lms/page.tsx`
- `/portal/lms/progress` — `apps/web/src/app/(portal)/portal/lms/progress/page.tsx`
- `/portal/lms/question-bank` — `apps/web/src/app/(portal)/portal/lms/question-bank/page.tsx`
- `/portal/lms/quiz-results` — `apps/web/src/app/(portal)/portal/lms/quiz-results/page.tsx`
- `/portal/lms/quizzes/[id]/attempt` — `apps/web/src/app/(portal)/portal/lms/quizzes/[id]/attempt/page.tsx`
- `/portal/lms/quizzes` — `apps/web/src/app/(portal)/portal/lms/quizzes/page.tsx`
- `/portal/lms/reports` — `apps/web/src/app/(portal)/portal/lms/reports/page.tsx`
- `/portal/lms/submissions` — `apps/web/src/app/(portal)/portal/lms/submissions/page.tsx`
- `/portal/lms/syllabus` — `apps/web/src/app/(portal)/portal/lms/syllabus/page.tsx`
- `/portal/marks-entry` — `apps/web/src/app/(portal)/portal/marks-entry/page.tsx`
- `/portal/messages` — `apps/web/src/app/(portal)/portal/messages/page.tsx`
- `/portal/notifications` — `apps/web/src/app/(portal)/portal/notifications/page.tsx`
- `/portal/operations` — `apps/web/src/app/(portal)/portal/operations/page.tsx`
- `/portal/outstanding-fees` — `apps/web/src/app/(portal)/portal/outstanding-fees/page.tsx`
- `/portal/page.tsx` — `apps/web/src/app/(portal)/portal/page.tsx`
- `/portal/payroll/adjustments` — `apps/web/src/app/(portal)/portal/payroll/adjustments/page.tsx`
- `/portal/payroll/advances` — `apps/web/src/app/(portal)/portal/payroll/advances/page.tsx`
- `/portal/payroll/approvals` — `apps/web/src/app/(portal)/portal/payroll/approvals/page.tsx`
- `/portal/payroll/final-settlements` — `apps/web/src/app/(portal)/portal/payroll/final-settlements/page.tsx`
- `/portal/payroll/loans` — `apps/web/src/app/(portal)/portal/payroll/loans/page.tsx`
- `/portal/payroll` — `apps/web/src/app/(portal)/portal/payroll/page.tsx`
- `/portal/payroll/payments` — `apps/web/src/app/(portal)/portal/payroll/payments/page.tsx`
- `/portal/payroll/payslips` — `apps/web/src/app/(portal)/portal/payroll/payslips/page.tsx`
- `/portal/payroll/periods` — `apps/web/src/app/(portal)/portal/payroll/periods/page.tsx`
- `/portal/payroll/process` — `apps/web/src/app/(portal)/portal/payroll/process/page.tsx`
- `/portal/payroll/reports` — `apps/web/src/app/(portal)/portal/payroll/reports/page.tsx`
- `/portal/payroll/runs` — `apps/web/src/app/(portal)/portal/payroll/runs/page.tsx`
- `/portal/payroll/settings` — `apps/web/src/app/(portal)/portal/payroll/settings/page.tsx`
- `/portal/procurement` — `apps/web/src/app/(portal)/portal/procurement/page.tsx`
- `/portal/promotion` — `apps/web/src/app/(portal)/portal/promotion/page.tsx`
- `/portal/report-cards` — `apps/web/src/app/(portal)/portal/report-cards/page.tsx`
- `/portal/reports/builder/[reportId]` — `apps/web/src/app/(portal)/portal/reports/builder/[reportId]/page.tsx`
- `/portal/reports/executions` — `apps/web/src/app/(portal)/portal/reports/executions/page.tsx`
- `/portal/reports/exports` — `apps/web/src/app/(portal)/portal/reports/exports/page.tsx`
- `/portal/reports` — `apps/web/src/app/(portal)/portal/reports/page.tsx`
- `/portal/reports/saved` — `apps/web/src/app/(portal)/portal/reports/saved/page.tsx`
- `/portal/reports/scheduled` — `apps/web/src/app/(portal)/portal/reports/scheduled/page.tsx`
- `/portal/reports/settings` — `apps/web/src/app/(portal)/portal/reports/settings/page.tsx`
- `/portal/reports/templates` — `apps/web/src/app/(portal)/portal/reports/templates/page.tsx`
- `/portal/results` — `apps/web/src/app/(portal)/portal/results/page.tsx`
- `/portal/search` — `apps/web/src/app/(portal)/portal/search/page.tsx`
- `/portal/sections` — `apps/web/src/app/(portal)/portal/sections/page.tsx`
- `/portal/settings/academic-sessions` — `apps/web/src/app/(portal)/portal/settings/academic-sessions/page.tsx`
- `/portal/settings/branches` — `apps/web/src/app/(portal)/portal/settings/branches/page.tsx`
- `/portal/settings/branding` — `apps/web/src/app/(portal)/portal/settings/branding/page.tsx`
- `/portal/settings/domains/[domainId]` — `apps/web/src/app/(portal)/portal/settings/domains/[domainId]/page.tsx`
- `/portal/settings/domains/connect` — `apps/web/src/app/(portal)/portal/settings/domains/connect/page.tsx`
- `/portal/settings/domains` — `apps/web/src/app/(portal)/portal/settings/domains/page.tsx`
- `/portal/settings/general` — `apps/web/src/app/(portal)/portal/settings/general/page.tsx`
- `/portal/settings/mobile-app` — `apps/web/src/app/(portal)/portal/settings/mobile-app/page.tsx`
- `/portal/settings/mobile` — `apps/web/src/app/(portal)/portal/settings/mobile/page.tsx`
- `/portal/settings/notifications` — `apps/web/src/app/(portal)/portal/settings/notifications/page.tsx`
- `/portal/settings` — `apps/web/src/app/(portal)/portal/settings/page.tsx`
- `/portal/settings/permissions` — `apps/web/src/app/(portal)/portal/settings/permissions/page.tsx`
- `/portal/settings/preferences` — `apps/web/src/app/(portal)/portal/settings/preferences/page.tsx`
- `/portal/settings/roles` — `apps/web/src/app/(portal)/portal/settings/roles/page.tsx`
- `/portal/settings/school` — `apps/web/src/app/(portal)/portal/settings/school/page.tsx`
- `/portal/settings/security` — `apps/web/src/app/(portal)/portal/settings/security/page.tsx`
- `/portal/settings/users/[userId]` — `apps/web/src/app/(portal)/portal/settings/users/[userId]/page.tsx`
- `/portal/settings/users/invite` — `apps/web/src/app/(portal)/portal/settings/users/invite/page.tsx`
- `/portal/settings/users` — `apps/web/src/app/(portal)/portal/settings/users/page.tsx`
- `/portal/setup` — `apps/web/src/app/(portal)/portal/setup/page.tsx`
- `/portal/staff-attendance` — `apps/web/src/app/(portal)/portal/staff-attendance/page.tsx`
- `/portal/students/[studentId]/edit` — `apps/web/src/app/(portal)/portal/students/[studentId]/edit/page.tsx`
- `/portal/students/[studentId]` — `apps/web/src/app/(portal)/portal/students/[studentId]/page.tsx`
- `/portal/students/certificates` — `apps/web/src/app/(portal)/portal/students/certificates/page.tsx`
- `/portal/students/exports` — `apps/web/src/app/(portal)/portal/students/exports/page.tsx`
- `/portal/students/id-cards` — `apps/web/src/app/(portal)/portal/students/id-cards/page.tsx`
- `/portal/students/import` — `apps/web/src/app/(portal)/portal/students/import/page.tsx`
- `/portal/students/new` — `apps/web/src/app/(portal)/portal/students/new/page.tsx`
- `/portal/students` — `apps/web/src/app/(portal)/portal/students/page.tsx`
- `/portal/students/promotions` — `apps/web/src/app/(portal)/portal/students/promotions/page.tsx`
- `/portal/students/reports` — `apps/web/src/app/(portal)/portal/students/reports/page.tsx`
- `/portal/students/settings` — `apps/web/src/app/(portal)/portal/students/settings/page.tsx`
- `/portal/students/transfers` — `apps/web/src/app/(portal)/portal/students/transfers/page.tsx`
- `/portal/students/withdrawals` — `apps/web/src/app/(portal)/portal/students/withdrawals/page.tsx`
- `/portal/subjects` — `apps/web/src/app/(portal)/portal/subjects/page.tsx`
- `/portal/support` — `apps/web/src/app/(portal)/portal/support/page.tsx`
- `/portal/support/tickets/[ticketId]` — `apps/web/src/app/(portal)/portal/support/tickets/[ticketId]/page.tsx`
- `/portal/support/tickets/new` — `apps/web/src/app/(portal)/portal/support/tickets/new/page.tsx`
- `/portal/tasks` — `apps/web/src/app/(portal)/portal/tasks/page.tsx`
- `/portal/teacher-attendance` — `apps/web/src/app/(portal)/portal/teacher-attendance/page.tsx`
- `/portal/teacher-workspace` — `apps/web/src/app/(portal)/portal/teacher-workspace/page.tsx`
- `/portal/teacher/analytics` — `apps/web/src/app/(portal)/portal/teacher/analytics/page.tsx`
- `/portal/teacher/announcements` — `apps/web/src/app/(portal)/portal/teacher/announcements/page.tsx`
- `/portal/teacher/attendance` — `apps/web/src/app/(portal)/portal/teacher/attendance/page.tsx`
- `/portal/teacher/class-teacher` — `apps/web/src/app/(portal)/portal/teacher/class-teacher/page.tsx`
- `/portal/teacher/classes/[id]` — `apps/web/src/app/(portal)/portal/teacher/classes/[id]/page.tsx`
- `/portal/teacher/classes` — `apps/web/src/app/(portal)/portal/teacher/classes/page.tsx`
- `/portal/teacher/examinations` — `apps/web/src/app/(portal)/portal/teacher/examinations/page.tsx`
- `/portal/teacher/homework` — `apps/web/src/app/(portal)/portal/teacher/homework/page.tsx`
- `/portal/teacher/lesson-plans` — `apps/web/src/app/(portal)/portal/teacher/lesson-plans/page.tsx`
- `/portal/teacher/marks` — `apps/web/src/app/(portal)/portal/teacher/marks/page.tsx`
- `/portal/teacher/meetings` — `apps/web/src/app/(portal)/portal/teacher/meetings/page.tsx`
- `/portal/teacher/messages` — `apps/web/src/app/(portal)/portal/teacher/messages/page.tsx`
- `/portal/teacher` — `apps/web/src/app/(portal)/portal/teacher/page.tsx`
- `/portal/teacher/schedule` — `apps/web/src/app/(portal)/portal/teacher/schedule/page.tsx`
- `/portal/teacher/search` — `apps/web/src/app/(portal)/portal/teacher/search/page.tsx`
- `/portal/teacher/students/[id]` — `apps/web/src/app/(portal)/portal/teacher/students/[id]/page.tsx`
- `/portal/teacher/students` — `apps/web/src/app/(portal)/portal/teacher/students/page.tsx`
- `/portal/teacher/tasks` — `apps/web/src/app/(portal)/portal/teacher/tasks/page.tsx`
- `/portal/teachers` — `apps/web/src/app/(portal)/portal/teachers/page.tsx`
- `/portal/timetable` — `apps/web/src/app/(portal)/portal/timetable/page.tsx`
- `/portal/transfers` — `apps/web/src/app/(portal)/portal/transfers/page.tsx`
- `/portal/transport/allocations` — `apps/web/src/app/(portal)/portal/transport/allocations/page.tsx`
- `/portal/transport/driver` — `apps/web/src/app/(portal)/portal/transport/driver/page.tsx`
- `/portal/transport` — `apps/web/src/app/(portal)/portal/transport/page.tsx`
- `/portal/transport/routes` — `apps/web/src/app/(portal)/portal/transport/routes/page.tsx`
- `/portal/transport/trips` — `apps/web/src/app/(portal)/portal/transport/trips/page.tsx`
- `/portal/transport/vehicles` — `apps/web/src/app/(portal)/portal/transport/vehicles/page.tsx`
- `/portal/website/analytics` — `apps/web/src/app/(portal)/portal/website/analytics/page.tsx`
- `/portal/website/appearance` — `apps/web/src/app/(portal)/portal/website/appearance/page.tsx`
- `/portal/website/builder/[pageId]` — `apps/web/src/app/(portal)/portal/website/builder/[pageId]/page.tsx`
- `/portal/website/builder` — `apps/web/src/app/(portal)/portal/website/builder/page.tsx`
- `/portal/website/cms/[[...section]]` — `apps/web/src/app/(portal)/portal/website/cms/[[...section]]/page.tsx`
- `/portal/website/domains` — `apps/web/src/app/(portal)/portal/website/domains/page.tsx`
- `/portal/website/media` — `apps/web/src/app/(portal)/portal/website/media/page.tsx`
- `/portal/website/navigation` — `apps/web/src/app/(portal)/portal/website/navigation/page.tsx`
- `/portal/website` — `apps/web/src/app/(portal)/portal/website/page.tsx`
- `/portal/website/pages` — `apps/web/src/app/(portal)/portal/website/pages/page.tsx`
- `/portal/website/preview` — `apps/web/src/app/(portal)/portal/website/preview/page.tsx`
- `/portal/website/publishing` — `apps/web/src/app/(portal)/portal/website/publishing/page.tsx`
- `/portal/website/seo/[[...slug]]` — `apps/web/src/app/(portal)/portal/website/seo/[[...slug]]/page.tsx`
- `/portal/website/setup` — `apps/web/src/app/(portal)/portal/website/setup/page.tsx`
- `/portal/website/templates` — `apps/web/src/app/(portal)/portal/website/templates/page.tsx`
- `/portal/website/versions/[[...slug]]` — `apps/web/src/app/(portal)/portal/website/versions/[[...slug]]/page.tsx`

## Backend and persistence boundaries

- Web portal pages and API handlers live in `apps/web/src/app/(portal)/portal` and `apps/web/src/app/api/v1/school`; server services are in `apps/web/src/server` and use the existing Prisma/PostgreSQL layer.
- Principal mobile screens call shared school API paths through the mobile session client. API and database integration requires the isolated QA PostgreSQL service, which was unavailable because Docker Desktop’s Linux engine did not connect.
- Create/update/delete, persistence across re-login, and cross-platform synchronization are not marked passed without isolated backend runtime evidence.
