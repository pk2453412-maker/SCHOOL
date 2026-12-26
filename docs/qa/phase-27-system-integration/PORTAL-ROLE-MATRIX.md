# Phase 27 — Verified Portal, Role, Route & Client Platform Matrix

**Verification Basis:** Inspected directly from `packages/permissions/src/registry/role-registry.ts` (`28` role templates: `2` `PLATFORM` + `26` `SCHOOL`), `apps/web/src/app/**` (`382` `/portal/*` pages across `71` subdirectories, `169` `/admin/*` & `/platform/*` pages, `53` partner-path pages, `1` dynamic multi-tenant `/(sites)/sites/[schoolSlug]` catch-all, `226` platform APIs, `637` school APIs), and `apps/mobile/app/**` (`424` TSX route files across `20` route groups).

---

## 1. Authoritative 28-Role Client Matrix

| Role Key | Display Name | Scope (`context`) | Website Surface | PWA Support | Android Route Group (`apps/mobile/app`) | Permission / Parity Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SUPER_ADMIN`** | Admin | `PLATFORM` | `/admin/*`, `/platform/*` (`PlatformAppShell`) | **NOT APPLICABLE** (`partner={false}`) | **NOT APPLICABLE** (blocked by `route-policy.ts`) | Requires fresh `TwoFactor` (`15 min`); `getVerifiedPlatformActor` rejects school sessions |
| **`SALES_EXECUTIVE`** | Sales Partner | `PLATFORM` | `/partner/*` (`PlatformAppShell partner`) | **SUPPORTED** (responsive web shell) | **NOT APPLICABLE** (no `(partner)` native routes) | Strictly scoped to CRM leads, prospects, demos, onboarding & attribution |
| **`SCHOOL_OWNER`** | School Owner | `SCHOOL` | `/portal/*`, `/portal/billing`, `/portal/activity` | **SUPPORTED** (`/manifest.webmanifest` -> `/portal/`) | `/(owner)`, shared `/(leadership)` | Zero `platform.*` grants; branch & session switcher enabled |
| **`SCHOOL_ADMIN`** | School Admin | `SCHOOL` | `/portal/*` | **SUPPORTED** | `/(admin)`, `/(leadership)` | Full school setup, RBAC, operations & compliance |
| **`PRINCIPAL`** | Principal | `SCHOOL` | `/portal/*` | **SUPPORTED** | `/(principal)`, `/(leadership)` | School-wide executive oversight & approvals |
| **`VICE_PRINCIPAL`** | Vice Principal | `SCHOOL` | `/portal/*` | **SUPPORTED** | `/(vice-principal)`, `/(leadership)` | 57 grants; daily operations, substitutions, approvals & academics |
| **`ACADEMIC_COORDINATOR`** | Academic Coordinator | `SCHOOL` | `/portal/academics/*`, `/portal/timetable/*`, `/portal/examinations/*` | **SUPPORTED** | `/(academic-coordinator)` | Timetable, syllabus, lesson plans & mark review (no `results.approve`/`publish`) |
| **`BRANCH_ADMIN`** | Branch Admin | `SCHOOL` | `/portal/*` (branch-filtered) | **SUPPORTED** | `/(branch)`, `/(leadership)` | Scoped strictly to assigned `authorizedBranchIds` |
| **`FINANCE_MANAGER`** | Finance Manager | `SCHOOL` | `/portal/finance/*`, `/portal/fee-structure/*`, `/portal/expenses/*` | **SUPPORTED** | `/(accountant)` | Full school finance, concessions, refunds & approvals |
| **`ACCOUNTANT`** | Accountant | `SCHOOL` | `/portal/finance/*`, `/portal/fee-collection/*`, `/portal/accounts/*` | **SUPPORTED** | `/(accountant)`, `/(leadership)/finance/*` | Fee collection, ledgers, cash/bank reconciliation & trial balance |
| **`FEE_COLLECTOR`** | Fee Collector | `SCHOOL` | `/portal/fee-collection/*` | **SUPPORTED** | `/(leadership)/finance/collect`, `ledger/[studentId]` | Collection & receipt issuance without ledger/refund override |
| **`ADMISSIONS_COORDINATOR`** | Admissions Coordinator | `SCHOOL` | `/portal/admissions/*` | **SUPPORTED** | `/(leadership)/admissions/*`, `/(receptionist)/enquiries` | Enquiry-to-application review, stage transitions & admission conversion |
| **`HR_MANAGER`** | HR Manager | `SCHOOL` | `/portal/hr/*`, `/portal/employees/*`, `/portal/payroll/*` | **SUPPORTED** | `/(hr)` (16 TSX files), `/(employee)` | Staff lifecycle, departments, payroll, leave approvals & sensitive profile separation |
| **`PAYROLL_CLERK`** | Payroll Clerk | `SCHOOL` | `/portal/payroll/*` | **SUPPORTED** | `/(hr)/payroll`, `/(leadership)` | Payroll runs & payslip prep |
| **`ATTENDANCE_CLERK`** | Attendance Clerk | `SCHOOL` | `/portal/attendance/*`, `/portal/employee-attendance/*` | **SUPPORTED** | `/(employee)`, shared attendance screens | Attendance capture & register checks |
| **`EXAM_CONTROLLER`** | Examination Controller | `SCHOOL` | `/portal/examinations/*`, `/portal/results/*`, `/portal/report-cards/*` | **SUPPORTED** | `/(roles)/exams*`, `/(leadership)/examinations*` | Exam creation, seating solver, invigilators, marks, grading & report cards |
| **`TEACHER`** | Teacher | `SCHOOL` | `/portal/teacher/*`, `/portal/teacher-workspace/*` | **SUPPORTED** | `/(teacher)` (27 screens) + `/(employee)` | Assigned classes/sections/subjects, attendance, homework, marks & lesson plans |
| **`CLASS_TEACHER`** | Class Teacher | `SCHOOL` | `/portal/teacher/*` (extended section actions) | **SUPPORTED** | `/(teacher)` | Teacher capabilities + homeroom class-teacher register & approvals |
| **`LIBRARIAN`** | Librarian | `SCHOOL` | `/portal/library/*` | **SUPPORTED** | `/(librarian)`, `/(employee)` | Catalog, barcode circulation, fines, renewals & library stock |
| **`TRANSPORT_MANAGER`** | Transport Manager | `SCHOOL` | `/portal/transport/*` | **SUPPORTED** | `/(transport)`, `/(employee)` | Fleet, routes, stops, capacity-checked allocations, checklists & telemetry monitor |
| **`TRANSPORT_DRIVER`** | Transport Driver | `SCHOOL` | `/portal/transport/*` (driver workspace view) | **SUPPORTED** (foreground GPS only) | `/(roles)/driver*` (21 files) + `/(employee)` | Pre-trip checklist, trip lifecycle, boarding/drop reconciliation & native background GPS |
| **`HOSTEL_WARDEN`** | Hostel Warden | `SCHOOL` | `/portal/hostel/*` | **SUPPORTED** | `/(roles)/hostel*` (25 files) + `/(employee)` | Buildings/floors/rooms/beds, roll call, leave/consent/gate passes & welfare gating |
| **`INVENTORY_MANAGER`** | Inventory Manager | `SCHOOL` | `/portal/inventory/*`, `/portal/procurement/*`, `/portal/assets/*` | **SUPPORTED** | `/(roles)/inventory*` (25 files) + `/(employee)` | Catalog, requisitions/PO/GRN 3-way recon, transfers, stocktakes & depreciation |
| **`INVENTORY_CLERK`** | Inventory Clerk | `SCHOOL` | `/portal/inventory/*` | **SUPPORTED** | `/(roles)/inventory*` (capability-restricted) | Day-to-day issues/receipts/counts without procurement approval or asset admin |
| **`FRONT_OFFICE_STAFF`** | Front Office Staff | `SCHOOL` | `/portal/front-office/*`, `/portal/guardians/*` | **SUPPORTED** | `/(receptionist)` (9 screens) + `/(employee)` | Visitors, QR pass verification, host appointments & guardian-verified pickup release |
| **`WEBSITE_MANAGER`** | Website Manager | `SCHOOL` | `/portal/website/*` (Visual Builder & CMS) | **SUPPORTED** | `/(leadership)/website`, `website-cms`, `/(employee)` | Site builder, CMS, media & `request_publication` (without final `publish`) |
| **`STUDENT`** | Student | `SCHOOL` | `/portal/*` (Student self-service) | **SUPPORTED** + White-label `/app/[slug]` | `/(student)` (26 screens) | Self-scoped timetable, LMS, quizzes, attendance, report cards, ID card & library |
| **`PARENT`** | Parent / Guardian | `SCHOOL` | `/portal/*` (Parent self-service) | **SUPPORTED** + White-label `/app/[slug]` | `/(parent)` (21+ screens) | Strictly linked children: attendance, homework, fee ledger/checkout, consent & bus |

---

## 2. Prompt Roles Without Standalone Role Keys (Module-Delegated)

Audited directly against `packages/permissions/src/registry/role-registry.ts`:
- **Cashier:** Mapped via `ACCOUNTANT` / `FEE_COLLECTOR` / `fees.collect` + `fees.view` (`/portal/finance/fees/collect`, `/(leadership)/finance/collect`).
- **Security Guard:** Mapped via `FRONT_OFFICE_STAFF` (`visitors.view`, `visitors.check_in`, student early pickup release & read-only hostel gate pass checks).
- **School Nurse:** Mapped via `students.view_sensitive`, `employees.view_sensitive`, `hostel.manage_sensitive` (health alerts, allergies, dietary notes, emergency contacts; standalone sick-bay module `NOT APPLICABLE`).
- **Lab Assistant:** Mapped via `ASSET_MANAGER` / `INVENTORY_*` / `ACADEMICS` specialized classrooms (`SCIENCE_LAB`, `COMPUTER_LAB`, practical timetables & lab assets; standalone experiment/chemical log `NOT APPLICABLE`).
- **Sports Manager:** Mapped via `SPORTS_FACILITY` timetable slots, `SPORTS_ACHIEVEMENT` certificates, `"Sports equipment"` inventory & CMS (`NOT APPLICABLE` for league/team fixtures).
- **Counsellor:** Mapped via `FrontOfficeAppointment`, confidential `StudentProfile.notes` (`students.view_sensitive`), confidential hostel welfare records & admission enquiry follow-ups (`NOT APPLICABLE` for clinical/referral logs).

---

## 3. Shared Non-Role Route Groups on Mobile (`20` Groups Total = `424` TSX Files)

- **Role Workspaces (14):** `(admin)`, `(owner)`, `(principal)`, `(vice-principal)`, `(academic-coordinator)`, `(branch)`, `(accountant)`, `(hr)`, `(teacher)`, `(librarian)`, `(transport)`, `(receptionist)`, `(student)`, `(parent)`.
- **Modular Operational & Leadership Groups (4):** `(roles)` (Driver, Hostel Warden, Inventory, Exams), `(leadership)` (shared admin/owner/VP/admissions/finance/students/website deep links), `(employee)` (shared staff self-service: profile, punch/attendance, leave, payslips, documents, tasks, assets), `(workspace)`.
- **Infrastructure & Shared Auth Groups (2):** `(auth)` (school discovery, login, OTP/2FA, password reset), `(shared)` (preferences, notifications, calendar, search, offline queue, updates).
