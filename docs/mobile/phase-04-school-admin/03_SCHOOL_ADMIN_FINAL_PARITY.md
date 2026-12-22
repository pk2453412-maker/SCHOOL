# 03 — School Admin Final Website-to-Mobile Parity

Machine-readable source: [02_SCHOOL_ADMIN_FINAL_PARITY.json](file:///c:/Users/i-Windows/Documents/BOT/docs/mobile/phase-04-school-admin/02_SCHOOL_ADMIN_FINAL_PARITY.json).

| Module | Website | Android (JS/Unit) | iPhone PWA | Backend Integration | Status | Remaining Issue |
| --- | --- | --- | --- | --- | --- | --- |
| Dashboard & 5-Tab Nav | `/portal/dashboard` | `/(admin)` | Source ready (untested) | Live APIs wired | IMPLEMENTED_UNIT_TESTED | Live screenshots pending Docker |
| Searchable Manage Hub | `/portal/*` | `/(admin)/manage` (5 groups) | Source ready (untested) | Capability/entitlement gated | IMPLEMENTED_UNIT_TESTED | None |
| Students & Lifecycle | `/portal/students/*` | List/Wizard/Profile/Promo/Transfer/Withdraw | Source ready (untested) | Exact schemas wired | IMPLEMENTED_UNIT_TESTED | Native photo/CSV pickers |
| Admissions & Enquiries | `/portal/admissions/*` | Applications + Enquiries | Source ready (untested) | `GET/PATCH` enquiries | PARTIAL | No backend enquiry `POST` |
| Guardians | `/portal/guardians` | List + Linked children sheet | Source ready (untested) | `GET /guardians/[id]` | IMPLEMENTED_UNVERIFIED | Live DB check pending |
| Academics & Sessions | `/portal/academics/*` | Sessions/Subjects/Allocations/Classes | Source ready (untested) | Exact schemas wired | IMPLEMENTED_UNIT_TESTED | Class/section create picker |
| Timetable & Subs | `/portal/timetable` | Daily viewer + Subs | Source ready (untested) | Existing APIs | PARTIAL | Full weekly grid builder web-first |
| Attendance & Approvals | `/portal/attendance/*` | Registers + Approval inbox | Source ready (untested) | Existing APIs | IMPLEMENTED_UNVERIFIED | Live sync pending Docker |
| ID Cards & Certificates | `/portal/students/*` | Generate/Revoke/Approve/Issue | Source ready (untested) | Exact enums wired | IMPLEMENTED_UNVERIFIED | `BUG-HR-P3-QR01` open |
| Fees & Finance | `/portal/finance/*` | Overview (Hermes-safe), Collect, Expenses, Reports, Ledger | Source ready (untested) | `fees` + `finance` APIs | IMPLEMENTED_UNIT_TESTED | Live DB reconciliation pending |
| Accounting/Budgets | `/portal/accounts` | Reports handoff + Accountant workspace | Source ready (untested) | Existing finance APIs | PARTIAL | Full journal editor web-first |
| HR & Payroll | `/portal/hr/*`, `/portal/payroll/*` | Workforce, Onboarding, Recruitment, Payroll review/approve/payslips | Source ready (untested) | Existing HR/Payroll APIs | IMPLEMENTED_UNVERIFIED | Disbursement stays web-only |
| Examinations | `/portal/examinations/*` | Directory & Detail | Source ready (untested) | Existing exams APIs | PARTIAL | Deep exam setup/report card designer web-first |
| LMS & Homework | `/portal/lms/*` | Lesson plans & Homework reviews | Source ready (untested) | Existing LMS APIs | PARTIAL | Course/quiz builder web-first |
| Campus Operations | Library/Transport/Hostel/Inventory/Reception | Unified desks + QR scanner | Source ready (untested) | Existing desk APIs | EXISTING_REUSED | Live hardware/GPS check pending |
| Communication | `/portal/communication/*` | Notices compose/list + Circulars | Source ready (untested) | `communication/announcements` | IMPLEMENTED_UNVERIFIED | Live delivery check pending |
| Website & Media | `/portal/website/*` | Overview, Pages, Media + web builder link | Source ready (untested) | `website/{overview,pages,media}` | IMPLEMENTED_UNIT_TESTED | Drag-drop visual builder web-first |
| Branding & Release | `/portal/settings/*` | Identity, accent colors, devices, APK note | Source ready (untested) | `settings/mobile` | IMPLEMENTED_UNIT_TESTED | Icon/app-name requires APK rebuild |
| School Settings | `/portal/settings/*` | Profile, regional, branches (read-only) | Source ready (untested) | `settings/{profile,branches}` | IMPLEMENTED_UNIT_TESTED | High-impact edits web-only |
| Users & Roles | `/portal/settings/users` | Searchable school-scoped directory | Source ready (untested) | `settings/users` (`users.view`) | IMPLEMENTED_UNIT_TESTED | Role mutations web-only |
| Subscription & Billing | `/portal/billing` | Plan, status, invoices, enabled modules | Source ready (untested) | `billing/overview` | IMPLEMENTED_UNIT_TESTED | Read-only on mobile |
| Activity Logs | `/portal/activity` | Searchable read-only audit timeline | Source ready (untested) | `school/activity` | IMPLEMENTED_UNIT_TESTED | Read-only |
| Support | `/portal/support/*` | Ticket list & create | Source ready (untested) | `support/tickets` | IMPLEMENTED_UNVERIFIED | Live test pending |
