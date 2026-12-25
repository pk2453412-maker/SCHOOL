# Phase 24 — School Owner / Management Portal Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 24 (Target Portal: School Owner / Director / Management — Website + PWA + Android App)  
**Discovery Basis:** Audit of `packages/permissions/src/registry/role-registry.ts` (`SCHOOL_OWNER`), `apps/web/src/features/dashboard-widgets/dashboard-presets.ts`, `apps/web/src/app/(portal)/portal/**`, `apps/web/src/server/school/school-erp.service.ts`, `apps/mobile/app/(owner)/**`, and `apps/mobile/src/features/owner/owner-api.ts`.

---

## 1. Discovered Management Role

Arclivo School Cloud defines a first-class **`SCHOOL_OWNER`** (`School Owner`) role in `packages/permissions/src/registry/role-registry.ts` with school-wide (`SCHOOL` scope) authority across branches, academic sessions, admissions, students, staff/HR, finance, hostel/transport/library operations, website/CMS, school billing, reports, and read-only audit timeline (`school.activity.view` / `audit_logs.view`), while cleanly separated from company-level SaaS `PLATFORM` controls (`SUPER_ADMIN` / `SALES_EXECUTIVE`).

---

## 2. Implemented Platform Modules

| Module / Capability | Website / PWA Surfaces (`apps/web`) | Android Surfaces (`apps/mobile`) | Backend / API Contracts |
| :--- | :--- | :--- | :--- |
| **Executive Management Dashboard** | `/portal` (`SchoolDashboardWorkspace` with `SCHOOL_OWNER` 20-widget preset) | `/(owner)/index.tsx` (`Today` / `This Month` / `Academic Session` financial selector, `LeadershipContextBar`, School at a Glance, Quick Actions, Smart Alerts, Activity preview) | `/api/v1/mobile/dashboards/admin`, `/api/v1/school/finance/dashboard`, `/api/v1/school/analytics/insights` |
| **Multi-Branch & Session Comparison** | Branch & Session switchers in portal shell; branch setup & reporting | `/(owner)/branches.tsx` (Search, Active/Inactive filters, side-by-side 2-branch comparison, `LeadershipContextBar` added in Phase 24) | `/api/v1/school/settings/branches`, `/api/v1/school/hr/reports` |
| **Executive Finance & Privacy Masking** | `/portal/finance`, `/portal/fee-collection`, `/portal/outstanding-fees`, `/portal/financial-reports` | `/(owner)/finance.tsx` (`Overview`, `Overdue` invoices -> Student Ledger, `Statements` Income/Expense/Net/Cash/Bank) + Eye Privacy Mask (`₹•••••`) | `/api/v1/school/finance/dashboard`, `/api/v1/school/finance/reports`, `/api/v1/school/fees/outstanding` |
| **Reports & Operational Snapshots** | `/portal/reports`, `/portal/analytics`, `/portal/attendance-reports` | `/(owner)/reports.tsx` (`HR & Staff`, school-timezone `Attendance` snapshot, `Saved Reports` -> Saved/Financial/HR reports) | `/api/v1/school/hr/reports`, `/api/v1/school/attendance/dashboard`, `/api/v1/school/reports` |
| **Approvals, Operations & Leadership Hubs** | `/portal/leave`, `/portal/admissions`, `/portal/hostel`, `/portal/transport`, `/portal/website` | `/(admin)/approvals`, `/(admin)/people`, `/(leadership)/{academics,admissions,hr,payroll,examinations,operations,notices,calendar,website}` via `/(owner)/more.tsx` | Role-scoped leadership APIs |
| **School Activity Timeline & School Subscription** | `/portal/activity` (`getSchoolActivityTimeline`), `/portal/billing` (`getSchoolBillingOverview`) | `/(owner)/activity.tsx` (read-only audit log), `/(owner)/subscription.tsx` (plan status & enabled modules), `/(owner)/alerts.tsx` | `/api/v1/school/activity`, `/api/v1/school/billing/overview` |
| **Employee Self-Service Separation** | Conditional personal workspace (`SCHOOL_EMPLOYEE` / linked identity) | Conditional `My Workspace` in `/(owner)/more.tsx` when `identities.employee` linked | `self-service.service.ts` |
