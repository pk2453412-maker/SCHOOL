# Phase 28 self-service portal foundation

## Current implementation

The centralized `(portal)` and `(self-service)` route groups remain part of one school application. The self-service layout resolves its school membership and tenant on the server, hides the administrator navigation, and renders `SelfServicePortalShell`. `/portal/self-service` discovers the self-service workspaces linked to that active user, school, and membership. `/api/v1/school/self-service` exposes the same bounded, tenant-scoped discovery response for web and future mobile clients.

The discovery query uses `withTenantTransaction` and only returns:

- Students with an active `student_account_links` row for this user and membership, plus basic enrollment and class labels.
- Children linked through an active guardian account link and active guardian relationship with `verified_at` set, plus per-relationship academic, attendance, fee, and document-access flags.
- The employee attached through an active employee account link, with name, employee number, and designation.
- Teacher workspace availability derived from recognized server-resolved role keys and an active teaching assignment in the selected academic session.

Static role landing pages at `/portal/student`, `/portal/parent`, `/portal/teacher`, and `/portal/employee` repeat the server-side identity check. A workspace that is not linked to the current membership renders unavailable. `@arclivo/portal-core` provides typed workspace kinds, identity-link resolution, separated capability lists, and typed navigation metadata.

## Security boundary and limitations

The student landing page reads its own attendance records through a self-service endpoint that resolves the active account link server-side, reads published assignments through the existing LMS API's self-student access mode, reads published results through the own-student examination service, and reads the currently published timetable for the student's active enrollment. The timetable endpoint accepts a date only; it never accepts student, class, branch, or session identity from the browser. The parent landing page reads published results only for active, verified guardian relationships with `canAccessAcademics`, and reads fee summaries only when the relationship exposes `canAccessFees`; finance authorization also checks the account-link membership. The employee workspace reads only the linked employee's attendance records and supports leave application through a service that resolves employee and branch from the active membership link. Payslips continue to use the existing self-employee payroll service.

This does not complete the four self-service products. Student text assignment submissions, enrolled-student quiz attempts, private student document downloads, parent leave requests through existing approval, and private employee payslip and document downloads are exposed through existing services. Parent attendance, issued fee balances and verified receipt history, authorized parent-shareable documents, published report-card downloads, meeting booking, and the shared support/profile-correction request center are available. Parent meeting booking requires a verified academic-enabled guardian relationship and an active enrollment in the selected session; the server checks branch scope and booking windows and claims slots transactionally. Profile corrections are stored as review requests and never directly mutate official records. The parent document permission is explicit, per-child, and denied by default; only verified report/transfer/certificate documents and issued certificates are returned by its private-file service. Online checkout UI, staff request review/routing, teacher meeting inbox, and employee asset return remain unavailable. Existing administrative ERP pages are not treated as end-user workflows. Each operation must continue to recheck the linked identity and guardian capability in its owning domain service.

Teacher discovery currently recognizes the server-resolved role keys `TEACHER`, `CLASS_TEACHER`, and `SUBJECT_TEACHER` only when an active teaching assignment exists in the selected session. Workspace selection in the UI is navigation only, not authorization. This slice does not create database models or migrations and does not claim RLS runtime validation.

Teacher marks discovery and writes use a forced teacher-assignment access mode, including for dual-role accounts. Examinations, assessment components, students, sections, and teaching-group members are filtered by active assignment, branch, academic session, the complete examination date range, and the linked enrollment. Bulk writes revalidate the component's class, section, group, student enrollment, and teacher assignment in the server transaction; submitted or under-review marks cannot be edited directly.

Teacher lesson planning has dedicated self-service endpoints with forced teacher-assignment access, including for dual-role accounts. Plans and transitions are restricted to the linked employee's own plans, active branch/session/class/subject/section assignments, and applicable assignment dates. Teacher-created plans require review, and authors cannot approve or request changes on their own plans. Draft activities are persisted with the plan. The generic LMS endpoints remain separate for authorized administrative workflows.

## Routes

Phase 28 self-service additions:

- GET /api/v1/school/self-service/student/profile and /employee/profile: identity-bound, read-only profile details and active enrollment/employment context.
- /portal/student/profile and /portal/employee/profile: personal profile pages that omit student health data and employee salary/bank information.
- GET /api/v1/school/self-service/employee/tasks: assigned tasks for the active linked employee and authorized branch scope.
- PATCH /api/v1/school/self-service/employee/tasks/:taskId: audited start or completion transition for an assigned task, using a status-conditional update.
- GET /api/v1/school/self-service/employee/assets: assets assigned to the active linked employee; acquisition cost and finance metadata are omitted.
- /portal/employee/tasks and /portal/employee/assets: responsive employee task and asset workspaces.
- /portal/parent/fees and /portal/parent/payments: selected-child fee ledger, issued invoice balances, verified payments, and existing authorized receipt downloads.
- /portal/parent/meetings: verified-child meeting slot discovery, booking, and cancellation.
- /portal/account/requests: support and profile-correction request submission and own request history.

- `GET /api/v1/school/self-service`: authenticated active-school membership discovery.
- `GET /api/v1/school/self-service/student/attendance`: own attendance summary and recent records.
- `GET /api/v1/school/self-service/student/homework`: published work for the student's active classroom audience.
- `GET /api/v1/school/self-service/student/results`: published results for the verified student's own account.
- `GET /api/v1/school/self-service/student/timetable?date=YYYY-MM-DD`: active published timetable for the verified student's active enrollment.
- `GET /api/v1/school/self-service/student/documents`: own private student documents, active identity-card PDFs, and issued certificates.
- `GET /api/v1/school/self-service/student/documents/:fileAssetId`: own private document stream, authorized against the active linked student on every download.
- `GET /api/v1/school/self-service/student/report-cards` and `GET /api/v1/school/self-service/student/report-cards/:id/pdf`: published, current own report cards through a forced self-student authorization context.
- `GET /api/v1/school/self-service/student/quizzes`: published quizzes for the active student's enrolled class/section and active course enrollments.
- `GET /api/v1/school/self-service/student/quizzes/attempts/:attemptId/result`: own quiz result under answer-release policy.
- `POST /api/v1/school/lms/quizzes/:id/start`, `/api/v1/school/lms/quiz-attempts/:id/autosave`, and `/api/v1/school/lms/quiz-attempts/:id/submit`: existing attempt services with personal-student authorization, active classroom enrollment, server deadlines, and per-question attempt ownership checks.
- `GET /api/v1/school/self-service/parent/results?studentId=<uuid>`: published results for verified guardian relationships with academic access. An optional selected child is checked against the active guardian link and academic-enabled relationship for every request.
- `GET /api/v1/school/self-service/parent/homework?studentId=<uuid>`: published audience-matched work and child submissions for verified relationships with academic access. When supplied, the child ID is checked against the LMS transaction's active guardian academic scope.
- `GET /api/v1/school/self-service/parent/attendance?month=YYYY-MM&studentId=<uuid>`: bounded verified-child attendance for relationships with attendance access. `studentId` is a selection hint only; the service re-resolves the active guardian link and verified attendance-enabled relationship on every request and returns `404` when that relationship is unavailable. The response includes minimal authorized child options for the selector.
- `GET|POST /api/v1/school/self-service/parent/leave`: guardian-submitted student leave requests for verified children with attendance access; submission follows configured school approvals.
- `POST /api/v1/school/self-service/parent/documents`: private shareable documents for one verified child, gated by `canAccessDocuments`; child ID is accepted in the JSON body, not the URL.
- `GET /api/v1/school/self-service/parent/documents/:fileAssetId`: private download that resolves the child through the authorized file record and rechecks/locks the guardian link, relationship, document, and file asset.
- `GET /api/v1/school/examinations/report-cards` and `GET /api/v1/school/examinations/report-cards/:id/pdf`: existing report-card listing/download, with linked-guardian access restricted to published results and academic-enabled child relationships.
- `GET /api/v1/school/self-service/teacher/marks/examinations`: current examinations matching the authenticated teacher's active subject/class assignments.
- `GET /api/v1/school/self-service/teacher/marks/:examinationId?componentId=<uuid>&scopeKey=<assigned-scope>`: assigned-component marks workspace with a roster restricted to the selected section or teaching group.
- `POST /api/v1/school/self-service/teacher/marks/:examinationId/bulk`: server-validated draft save or review submission for the selected assigned scope.
- `GET|POST /api/v1/school/self-service/teacher/lesson-plans`: own lesson plans, active assignment options, and review-required draft creation.
- `POST /api/v1/school/self-service/teacher/lesson-plans/:id/review`: teacher-owned draft submission or completion, with no teacher approval action.
- `GET /api/v1/school/self-service/employee/attendance?month=YYYY-MM`: own employee attendance history.
- `GET|POST /api/v1/school/self-service/employee/leave`: own leave history and server-bound employee leave submission.
- `GET /api/v1/school/self-service/employee/payslips`: own payslip summary without storage keys.
- `GET /api/v1/school/self-service/employee/payslips/:payslipId`: authorized private PDF download.
- `GET /api/v1/school/lms/assignments`: published assignments filtered by active enrollment, classroom, and audience for students/guardians.
- `POST /api/v1/school/lms/assignments/:id/submit`: existing LMS submission service, with membership-bound student identity and idempotency ownership.
- `/portal/self-service`: available linked workspace cards.
- `/portal/student`, `/portal/parent`, `/portal/teacher`, `/portal/employee`: identity-checked landing pages.
- `/portal/student/results`: published own-student result view.
- `/portal/student/timetable`: published own-student timetable view.
- `/portal/parent/academics`: verified children's published result overview.
- `/portal/parent/attendance`: verified children's attendance overview.
- `/portal/parent/fees` and `/portal/parent/payments`: child fee ledger, issued invoices, verified payments, and authorized receipt downloads.
- `/portal/parent/meetings`: meeting booking for active verified children; parents can cancel only their own future bookings.
- `/portal/account/requests`: own service request and profile-correction request history.
- `/portal/parent/leave`: verified-child student leave application and request history.
- `/portal/parent/documents`: child-scoped verified report/transfer/certificate documents, issued certificates, and published generated report cards.
- `/portal/student/homework`: published audience-matched work and text submissions.
- `/portal/student/documents`: private student document list and download center.
- `/portal/student/quizzes`: active-class quizzes, server-backed attempt/autosave/submit flow, and released results.
- `/portal/account/notifications` and `/portal/account/preferences/notifications`: account-recipient-scoped notification inbox and existing user preference controls.
- `/portal/account/preferences`: current school/branch/session context and theme switch.
- `/portal/account/security`: own active authenticated sessions and two-factor status; the MFA enrollment flow is not available in this page.
- `/portal/employee/leave`: own leave application and history.
- `/portal/employee/payslips`: own private payslip downloads.
- `/portal/teacher/marks`: assigned examination marks entry with section/group selection and review submission.
- `/portal/teacher/lesson-plans`: assignment-scoped lesson-plan drafts and submission for authorized review.

## Next implementation work

Status update (2026-12-13): employee task/asset pages, parent verified-payment/receipt history, parent meeting booking, and request submission/history are implemented. The request page has no authorized school-staff review or department-routing workflow, and payment orders still lack an end-user checkout completion flow.

Employee task and asset routes recheck the active employee account link and branch authorization for each operation. Task updates accept only IN_PROGRESS and COMPLETED, reject closed or unsupported transitions, protect concurrent changes, and append an audit event. Parent fee and receipt reads reuse the existing finance services, which independently recheck guardian fee access.

Continue with parent online checkout, teacher meeting inbox and attachment review, complete bilingual localization, generated mobile API contracts, and account MFA controls. `next build --webpack` remains blocked because Webpack parses the Windows native Argon2 `.node` binary from the shared auth package. Add database-backed RLS, authorization integration, accessibility, and mobile browser tests before claiming production readiness. The additive guardian-document migration and meeting RLS behavior still require configured PostgreSQL verification. The Phase 29 native application remains out of scope.
