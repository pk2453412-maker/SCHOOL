# 01 — School Admin Website Portal Audit (Phase 03)

## Scope & Role
- Target role: `SCHOOL_ADMIN` (inside the existing shared school-branded app `apps/mobile`; no separate School Admin APK).
- Protected workspaces untouched: `SCHOOL_OWNER` (`/(owner)`), `PRINCIPAL` (`/(principal)`), `TEACHER`, `STUDENT`, `PARENT`, `HR`, `ACCOUNTANT`, `LIBRARIAN`.
- Web reference: `apps/web/src/app/(portal)/portal/` (**352 measured `page.tsx` routes** across school modules) and `apps/web/src/app/api/v1/school/*`.

## Phase 3 Web Modules Audited
- **Students (`students`: 13 pages)** — directory, admission wizard, profile, documents, ID cards, certificates, promotions, transfers, withdrawals, import/export, analytics.
- **Guardians (`guardians`: 2 pages)** — directory, linked children/siblings detail.
- **Admissions (`admissions`: 6 pages)** — applications list/review/convert, enquiries follow-up.
- **Employees & HR Phase 3 (`employees`: 3, `departments`: 1, `designations`: 1, `id-cards`: 1, `certificates`: 1, `hr`: 20)** — reused via existing `(leadership)/employees/[id]`, `(leadership)/hr`, and `(hr)/{add-employee,departments,documents,document-issue,lifecycle}`.
- **Academics (`academics`: 12, `classes`: 1, `sections`: 1, `subjects`: 1, `teachers`: 1, `timetable`: 1, `calendar`: 1, `settings`: 19)** — sessions, classes/sections, subjects, teacher allocations, class teacher assignment, daily timetable, substitutes, workload, calendar/holidays.
- **Attendance & Leave (`attendance`: 8, `leave`: 2, shortcuts: 4)** — student/staff registers, bulk draft/submit, corrections, leave decisions.
- **Approvals & Reports (`tasks`: 1, `reports`: 8, `attendance-reports`: 1, `activity`: 1)** — unified approvals inbox, reports workspace, audit timeline.

## Key Defect Caught & Fixed During Phase 03 Audit
1. **`app/(admin)/index.tsx` floating-point money bug:** Previously computed `Number(fin.feesCollectedThisMonthMinor) / 100` and passed to `formatCurrency()`. Replaced with Hermes-safe `formatMinorMoney()` (pure string grouping, zero `bigint` → `Intl.NumberFormat` crash).
2. **`app/(admin)/index.tsx` missing operational sections:** Added `Action Required` (pending approvals, unverified HR docs, expiring contracts), `Attendance Summary` (student + staff breakdown), `Today's Schedule` (with substitute highlight), and `Recent Activity` (`summary` + `branchName`).
3. **`app/(admin)/_layout.tsx` navigation mismatch:** Upgraded bottom tabs from `Home / People / Tasks / Reports / More` to `Home / People / Manage / Approvals / More` (EN + HI) per Phase 03 specification, keeping `reports`, `operations`, and `role-workspace` as hidden routes (`href: null`).
4. **`app/(admin)/people.tsx` ESLint `react-hooks/set-state-in-effect` error:** Replaced synchronous `setTab` inside `useEffect` with pure derived `tab` resolution.
