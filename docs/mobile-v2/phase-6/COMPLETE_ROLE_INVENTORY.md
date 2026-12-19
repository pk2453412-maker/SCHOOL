# Phase 6 — Complete Role Inventory

**Source of truth:** `apps/mobile/src/permissions/role-capabilities.ts` (`SCHOOL_ROLE_CAPABILITY_MATRIX`), `packages/api-client/src/index.ts` (`MobileWorkspaceRole`, `MobileBootstrapPayload`), `apps/mobile/app` route groups.

**Workspaces:** 5 mobile workspace families (STUDENT, PARENT, TEACHER, EMPLOYEE, ADMIN) mapped to 9 Expo Router route groups.

**Platform administration and the separate sales application are excluded from the school mobile workspace.**

## Role Profiles (26 total)

| # | Role Key | Workspace Family | Dashboard Route | Scope Level | Auth Requirement | School Restriction | Branch Restriction | Record Restriction | Existing Mobile Coverage | Missing Mobile Functionality |
|---|----------|-----------------|-----------------|-------------|-----------------|-------------------|-------------------|-------------------|-------------------------|-----------------------------|
| 1 | SCHOOL_OWNER | ADMIN | /(admin) | SCHOOL | School credentials + MFA | Full tenant access | All branches | Strict tenant isolation via schoolId RLS | Admin dashboard, people, approvals, reports, operations, settings, security, notifications | None — platform-level role, web ERP preferred for governance |
| 2 | SCHOOL_ADMIN | ADMIN | /(admin) | SCHOOL | School credentials + MFA | Full school access | All branches | schoolId tenant scope; cannot alter protected billing/platform governance | Admin dashboard, people, approvals, reports, operations, settings, security, notifications | None |
| 3 | BRANCH_ADMIN | ADMIN | /(admin) | BRANCH | School credentials + MFA | Assigned branches only | Assigned branchIds | Scoped to assigned branchIds; cannot mutate school-wide owner roles | Admin dashboard (subset), people, approvals, reports | Branch-scoped operations desk filtering |
| 4 | PRINCIPAL | ADMIN (principal profile) | /(principal) | SCHOOL | School credentials + MFA | Authorized branches | N/A | Academic & admin leadership; payroll & finance restricted | Principal dashboard, academics, approvals, reports, more | None |
| 5 | VICE_PRINCIPAL | ADMIN (principal profile) | /(principal) | BRANCH | School credentials + MFA | Assigned branch academics | N/A | Scoped to assigned branch academics & discipline; payroll & fee overrides denied | Principal dashboard (subset), academics, approvals | None |
| 6 | ACADEMIC_COORDINATOR | ADMIN (principal profile) | /(principal) | BRANCH | School credentials + MFA | Assigned branch | N/A | Curriculum, timetable, class oversight only; HR payroll & finance denied | Principal academics/reports | None |
| 7 | EXAMINATION_CONTROLLER | ADMIN (principal profile) | /(principal) | SCHOOL | School credentials + MFA | Authorized branches | N/A | Exam schedules, marks moderation, result publication only | Principal academics/reports | Examination controller-specific result locking controls |
| 8 | TEACHER | TEACHER | /(teacher) | CLASS_OR_SUBJECT | Employee credentials + MFA | Assigned classes/subjects | N/A | Strictly assigned classes/subjects in current session | Full teacher workspace (classes, attendance, homework, marks, lesson plans, etc.) | None |
| 9 | CLASS_TEACHER | TEACHER | /(teacher) | CLASS_OR_SUBJECT | Employee credentials + MFA | Homeroom section | N/A | Scoped to assigned homeroom section & subjects | Full teacher workspace | None |
| 10 | ACCOUNTANT | ADMIN | /(admin) | BRANCH | Employee credentials + MFA | Finance-scoped | Assigned branch | Finance, fee collection & ledger exports only; academic marks mutation denied | Admin dashboard, people, reports, operations (finance) | Dedicated fee collection, invoice, receipt, expense, refund workflows |
| 11 | HR_MANAGER | ADMIN | /(admin) | SCHOOL | Employee credentials + MFA | School-wide | N/A | Employee directory, attendance, leave & payroll oversight; LMS grading denied | Admin dashboard, people, approvals, reports | Dedicated onboarding, recruitment, payroll management, document administration |
| 12 | RECEPTIONIST | ADMIN | /(admin) | BRANCH | Employee credentials + MFA | Front desk | Assigned branch | Front desk enquiries & visitor logs only; financial ledger & student marks denied | Shared operations desk (visitor check-in/check-out), admin operations | Dedicated visitor pass, appointment, enquiry workflows |
| 13 | ADMISSION_MANAGER | ADMIN | /(admin) | BRANCH | Employee credentials + MFA | Admissions pipeline | Assigned branch | Admissions pipeline & applicant documents only | Leadership admissions (list, detail) | Dedicated verification, enrollment conversion workflows |
| 14 | LIBRARIAN | EMPLOYEE | /(employee) | BRANCH | Employee credentials + MFA | Branch library | Assigned branch | Own employee HR self-service + branch library desk where granted | Employee self-service + shared operations (library catalogue, barcode return) | Dedicated book issue, renewals, reservations, scanner integration |
| 15 | TRANSPORT_MANAGER | EMPLOYEE | /(employee) | BRANCH | Employee credentials + MFA | Branch routes/trips | Assigned branch | Own employee HR self-service + assigned branch routes/trips | Employee self-service + shared operations (trips) | Dedicated vehicle/route management, student allocation, boarding |
| 16 | TRANSPORT_DRIVER | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Own records | N/A | Strictly own employee self-service records | Employee self-service (attendance, tasks, leave, payslips) | None |
| 17 | BUS_ATTENDANT | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Own records | N/A | Strictly own employee self-service records | Employee self-service (attendance, tasks, leave) | None |
| 18 | HOSTEL_WARDEN | EMPLOYEE | /(employee) | BRANCH | Employee credentials + MFA | Branch hostel | Assigned branch | Own employee HR self-service + branch hostel supervision | Employee self-service + shared operations (hostels) | Dedicated room allocation, roll call, leave approval, gate return |
| 19 | INVENTORY_MANAGER | EMPLOYEE | /(employee) | BRANCH | Employee credentials + MFA | Branch inventory | Assigned branch | Own employee HR self-service + branch inventory balances | Employee self-service + shared operations (inventory balances) | Dedicated stock receipts, issues, transfers, stocktake |
| 20 | INVENTORY_CLERK | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Own records | N/A | Strictly own employee self-service records | Employee self-service | None |
| 21 | PROCUREMENT_MANAGER | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Self + admin grant | N/A | Own employee self-service; admin procurement desk requires explicit grant | Employee self-service | Dedicated purchase request workflow |
| 22 | ASSET_MANAGER | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Self + assigned assets | N/A | Own employee self-service & assigned assets | Employee self-service (assets) | None |
| 23 | FRONT_OFFICE_STAFF | EMPLOYEE | /(employee) | SELF | Employee credentials + MFA | Own account link | N/A | Strictly own employee account link records only | Employee self-service (payslips, documents, assets) | None |
| 24 | WEBSITE_MANAGER | ADMIN | /(admin) | SCHOOL | Employee credentials + MFA | CMS scope | N/A | School CMS & announcements only; student records, attendance & finance denied | Admin dashboard, more, notifications | Dedicated CMS page/media management (web destination for complex visual builder) |
| 25 | STUDENT | STUDENT | /(student) | SELF | Student credentials + MFA | Own student record | N/A | Strictly active student_account_link; peer records & staff tools denied | Full student workspace (26 screens) | None |
| 26 | PARENT | PARENT | /(parent) | LINKED_CHILD | Parent credentials + MFA | Linked verified children | N/A | Strictly verified student_guardian_relationships with per-child flags | Full parent workspace | None |

## Authentication Requirements (all roles)

- School selection (discover school by code/name)
- Employee/student/parent credentials
- Secure session restoration (refresh token, secure storage)
- Role resolution from bootstrap payload
- Employee/student/parent record linking to correct identity
- Department/branch context from bootstrap
- Password recovery (request/confirm recovery)
- Two-factor authentication support
- Logout with secure cleanup (push unregister, cache purge, secure storage clear)

## Workspace Family Mapping

| Workspace Family | MobileWorkspaceRole | Route Groups | Roles |
|-----------------|-------------------|--------------|-------|
| STUDENT | STUDENT | /(student) | STUDENT |
| PARENT | PARENT | /(parent) | PARENT |
| TEACHER | TEACHER | /(teacher) | TEACHER, CLASS_TEACHER |
| EMPLOYEE | EMPLOYEE | /(employee) | LIBRARIAN, TRANSPORT_MANAGER, TRANSPORT_DRIVER, BUS_ATTENDANT, HOSTEL_WARDEN, INVENTORY_MANAGER, INVENTORY_CLERK, PROCUREMENT_MANAGER, ASSET_MANAGER, FRONT_OFFICE_STAFF |
| ADMIN | ADMIN | /(admin), /(principal), /(leadership) | SCHOOL_OWNER, SCHOOL_ADMIN, BRANCH_ADMIN, PRINCIPAL, VICE_PRINCIPAL, ACADEMIC_COORDINATOR, EXAMINATION_CONTROLLER, ACCOUNTANT, HR_MANAGER, RECEPTIONIST, ADMISSION_MANAGER, WEBSITE_MANAGER |

## Custom Roles

Custom roles are supported dynamically through the capability model:
- Navigation generated from actual capability flags (no unauthorized module exposure)
- No automatic privilege elevation
- Fallback dashboard: /(workspace)/select
- Permission-aware actions
- Permission refresh on workspace switch
- Correct cache isolation via workspaceEpoch bump

## Missing Functionality (Documented, Not Blocked)

The following role-specific dedicated workflows require backend API endpoints not yet present in `MOBILE_ENDPOINTS`. They are documented as web-only or future mobile work:

| Role | Missing Mobile Workflow | Reason | Web Destination |
|------|------------------------|--------|-----------------|
| ACCOUNTANT | Fee collection, invoice management, receipt management, refunds, expense management, financial reports | No dedicated finance mobile endpoints in MOBILE_ENDPOINTS | Web ERP finance module |
| HR_MANAGER | Employee onboarding, recruitment management, payroll processing, document administration | No dedicated HR mobile endpoints | Web ERP HR module |
| RECEPTIONIST | Visitor pass, appointment management, enquiry workflows | No dedicated front-office mobile endpoints | Web ERP front-office module |
| ADMISSION_MANAGER | Document verification, enrollment conversion | No dedicated admissions mobile endpoints | Web ERP admissions module |
| LIBRARIAN | Book issue, renewals, reservations | No dedicated library mobile endpoints | Web ERP library module |
| TRANSPORT_MANAGER | Vehicle/route management, student allocation, boarding | No dedicated transport mobile endpoints | Web ERP transport module |
| HOSTEL_WARDEN | Room allocation, roll call, gate return | No dedicated hostel mobile endpoints | Web ERP hostel module |
| INVENTORY_MANAGER | Stock receipts, issues, transfers, stocktake | No dedicated inventory mobile endpoints | Web ERP inventory module |
| WEBSITE_MANAGER | Complex visual-builder page editing | Not suitable for mobile | Web ERP CMS |

## Verification Status

- Role profile inventory: PASS (26 source definitions enumerated)
- Workspace family inventory: PASS (5 API roles, 9 app route groups)
- Role-specific backend login: BLOCKED (no isolated QA endpoint/accounts — see REMAINING_BLOCKERS.md)
- Workspace feature completeness: PARTIALLY_TESTED (see CROSS_ROLE_REGRESSION_REPORT.md)
