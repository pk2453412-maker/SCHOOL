# 03 — School Owner Website-to-Mobile Feature Parity (Phase 02)

Machine-readable source: [02_SCHOOL_OWNER_FEATURE_PARITY.json](file:///c:/Users/i-Windows/Documents/BOT/docs/mobile/phase-02-school-owner/02_SCHOOL_OWNER_FEATURE_PARITY.json).

| ID | Module | Feature | Mobile Route | API | Status |
| --- | --- | --- | --- | --- | --- |
| OWN-01 | Dashboard | Executive Overview & KPIs | `/(owner)` | `mobile/dashboards/admin`, `school/finance/dashboard` | IMPLEMENTED_UNIT_TESTED |
| OWN-02 | Dashboard | Privacy toggle & period filter | `/(owner)`, `/(owner)/finance` | Client Zustand store | IMPLEMENTED_UNIT_TESTED |
| OWN-03 | Branches | Search, filter & 2-branch comparison | `/(owner)/branches` | `school/settings/branches`, `school/hr/reports` | IMPLEMENTED_UNIT_TESTED |
| OWN-04 | Finance | Collections, outstanding, overdue, rate | `/(owner)/finance` (Overview) | `school/finance/dashboard` | IMPLEMENTED_UNIT_TESTED |
| OWN-05 | Finance | Overdue invoices & student ledger link | `/(owner)/finance` (Overdue) | `school/fees/outstanding` | IMPLEMENTED_TYPECHECKED |
| OWN-06 | Finance | Income, expense, net, cash, bank summary | `/(owner)/finance` (Statements) | `school/finance/reports` (+ dashboard fallback) | IMPLEMENTED_UNIT_TESTED |
| OWN-07 | Finance | Collect fee, expense approvals, full reports | `/(leadership)/finance/*` | Existing finance APIs | EXISTING_REUSED |
| OWN-08 | Reports | HR & Staff breakdown by dept/branch | `/(owner)/reports` (HR & Staff) | `school/hr/reports` | IMPLEMENTED_TYPECHECKED |
| OWN-09 | Reports | Daily student/staff attendance & pending | `/(owner)/reports` (Attendance) | `school/attendance/dashboard` | IMPLEMENTED_TYPECHECKED |
| OWN-10 | Reports | Saved reports hub | `/(owner)/reports` (Saved Reports) | Existing reports APIs | IMPLEMENTED_TYPECHECKED |
| OWN-11 | Alerts | Smart insights & expiring contracts | `/(owner)/alerts` | `school/analytics/insights`, `school/hr/reports` | IMPLEMENTED_UNIT_TESTED |
| OWN-12 | Audit | Read-only school activity timeline | `/(owner)/activity` | `school/activity` | IMPLEMENTED_UNIT_TESTED |
| OWN-13 | Subscription | Read-only plan, renewal, invoices, modules | `/(owner)/subscription` | `school/billing/overview` | IMPLEMENTED_UNIT_TESTED |
| OWN-14 | Operations | Academics, people, admissions, HR, payroll, exams, campus ops, approvals, notices, calendar, website | `/(owner)/more` -> `/(admin)/*`, `/(leadership)/*` | Existing ERP APIs | EXISTING_REUSED |
| OWN-15 | Self-Service | Conditional `My Workspace` | `/(owner)/more` -> `/(employee)/*` | `bootstrap.workspaces.identities.employee` | IMPLEMENTED_UNIT_TESTED |
| OWN-16 | Branch Admin | Live KPI binding fix on shell | `/(roles)/branch-admin` | `mobile/dashboards/admin` | IMPLEMENTED_TYPECHECKED |
| OWN-17 | Web-Only | Branch mutations, billing changes, platform controls | Intentionally excluded from mobile | N/A | INTENTIONALLY_READ_ONLY_ON_MOBILE |

**Note:** Live PostgreSQL / running Next.js API verification is pending because Docker Desktop was offline during this session; status values accurately distinguish unit-tested vs typechecked/bundled vs reused screens.
