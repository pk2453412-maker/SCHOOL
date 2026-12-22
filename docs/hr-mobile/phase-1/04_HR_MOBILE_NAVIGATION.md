# 03 — HR Mobile Navigation & Design System

## Five-Item Bottom Navigation (`apps/mobile/app/(hr)/_layout.tsx`)
1. **Home** (`index.tsx`) — HR Operations Dashboard: 4 KPI tiles (`Total Staff`, `Present Today`, `On Leave`, `Pending Approvals`), 3×2 quick actions, pending doc/onboarding/contract alerts, department strength bars.
2. **Employees** (`employees.tsx`) — Search, filter chips (`All`, `Teaching`, `Non-Teaching`, `Active`, `Onboarding`), Add Employee CTA, Departments link, opens `/(leadership)/employees/[id]`.
3. **Attendance** (`attendance.tsx`) — Date stepper (`Prev` / `Today` / `Next`), summary KPIs (`Total Staff`, `Present`, `Absent`, `Missing Check-outs`), staff attendance register w/ late minutes & check-in time, link to `Shifts` & `Corrections`.
4. **Approvals** (`approvals.tsx`) — Unified segmented **Leave Requests** & **Attendance Corrections** approval center with `Pending` / `Approved` / `Rejected` / `All` filters + `BottomSheet` decision dialog with optional review note.
5. **More** (`more.tsx`) — Divided clearly into **HR OPERATIONS** (`Departments & Designations`, `Shift Management`, `Leave Management`, `Payroll`, `Onboarding`, `Recruitment`, `Documents & ID Cards`, `Employee Assets`, `HR Reports & Analytics`, `Staff Notices`) and **EMPLOYEE SERVICES** (`My Attendance`, `My Leave`, `My Payslips`, `My Documents`, `My Assets`), plus account settings & secure logout.

## Hidden Workflow Routes (`href: null`)
- `add-employee` (3-step wizard → `POST /api/v1/school/employees`)
- `departments` (Departments & Designations tabs + create `BottomSheet`)
- `shifts` (Shift list + create `BottomSheet`)
- `leave` (Leave Types + Leave Requests overview)
- `assets` (School asset directory)
- `documents` (Pending doc verification, expiring contracts, Web ERP ID card & certificate links)
- `reports` (Workforce analytics by Department/Category/Branch/Employment Type/Status + expiring contracts)

## Localization
- `apps/mobile/src/features/hr/hr-locale.ts` (`HR_HINDI` + `useHrLocale()`).
- Full Hindi tab labels verified: `होम`, `कर्मचारी`, `उपस्थिति`, `स्वीकृतियाँ`, `अधिक`.
