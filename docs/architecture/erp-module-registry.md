# ERP Module Registry & Dynamic Sidebar Architecture

## Centralized Registry
All ERP modules and groups live in `apps/web/src/features/navigation/erp-module-registry.ts` using explicit allowlisted icons mapped via `erp-icon-registry.tsx`.

### Registered Groups (13)
1. `workspace` — Overview, Activity, Calendar, Notifications, My tasks, Setup progress, Global search (`AVAILABLE`)
2. `student_management` — Admissions intake (`PARTIAL` / intake live); Students, Guardians, Promotion, ID cards, Certificates, Transfers (`PLANNED`)
3. `human_resources` — Teachers, Employees, Departments, Designations, Staff attendance, Leave management, Payroll (`PLANNED`)
4. `academic_management` — Academic sessions (`AVAILABLE`); Classes, Sections, Subjects, Timetable, Homework, Learning materials (`PLANNED`)
5. `attendance` — Student attendance, Teacher attendance, Employee attendance, Attendance reports (`PLANNED`)
6. `finance` — Fee structure, Fee collection, Outstanding fees, Discounts, Expenses, Income, Accounts, Financial reports (`PLANNED`)
7. `examinations` — Examination schedules, Marks entry, Grading, Results, Report cards, Performance reports (`PLANNED`)
8. `school_operations` — Library, Transport, Hostel, Inventory, Assets, Visitors (`PLANNED`)
9. `communication` — Public notices, Notification preferences (`AVAILABLE`); Internal announcements, Messages (`PLANNED`)
10. `website` — Website overview, Visual builder, CMS, Pages, Media, Domains, SEO, Publication & versions, Analytics (`AVAILABLE`)
11. `administration` — Users, Roles, Permissions, Branches, Audit logs (`AVAILABLE`)
12. `business_services` — Subscription & billing, Support tickets, Help center (`AVAILABLE`)
13. `settings` — School profile, Branding, Regional settings, Account & workspace, Security (`AVAILABLE`)

## Access Evaluation Precedence (`evaluateERPModuleAccess`)
Every module evaluates distinctly into one of six states:
1. `DISABLED` — globally turned off
2. `PLANNED_MODULE` — blocked permanently from operational use regardless of subscription `featureKey` or role permissions
3. `SCHOOL_SUSPENDED` — restricts suspended schools exclusively to Subscription, Support, Help center, and Security
4. `PERMISSION_DENIED` — actor lacks required RBAC grants (after subtracting explicit denies)
5. `SUBSCRIPTION_RESTRICTED` — permitted user lacks active plan entitlement (renders clear upgrade indicator when authorized)
6. `ACCESSIBLE` — enabled and permitted

Hiding sidebar items is presentation-only; every protected App Router page and `/api/v1/school/*` handler independently enforces authorization server-side.
