# Phase 08 — HR feature inventory

Inventory is derived from the checked-in App Router, API route and mobile route trees. Presence in source is not runtime verification.

Previous QA report folders for Phases 1–6 are present. No Phase 07 HR/accountant report was found in this repository.

## Website and PWA

Website HR routes (`apps/web/src/app/(portal)/portal/hr/`):

| Area | Route pages found |
| --- | --- |
| Overview | `/portal/hr` |
| Employee structure | `departments`, `designations`, `organization-chart`, `reports`, `settings`, `import`, `exports` |
| Employee lifecycle | `onboarding`, `contracts`, `transfers`, `promotions`, `separation` |
| Talent and growth | `recruitment`, `performance`, `training` |
| Pay and documents | `compensation`, `salary-structures`, `id-cards`, `certificates` |

PWA serves the shared Next.js application and has `manifest.webmanifest` and a school-scoped service-worker route. This means the route source is shared; install, offline behavior, push delivery and PWA-specific browser rendering were not exercised.

## Functional groupings counted

1. Dashboard and analytics.
2. School/branch/session settings and HR configuration.
3. Employee directory, profiles and lifecycle.
4. Teacher and non-teaching employee categories.
5. Departments, designations and organization chart.
6. Recruitment, vacancies, applications, candidates, interviews and offers.
7. Onboarding and joining.
8. Employee documents, verification, ID cards and certificates.
9. Attendance, shifts, punches, overtime and corrections.
10. Leave, policies, balances and approvals.
11. Compensation, salary structures and payroll.
12. Salary advances, loans, payments and payslips.
13. Performance, appraisals, training, promotions, transfers and separation.
14. Employee self-service, requests, notifications, imports and exports.

## Android

Dedicated HR route group (`apps/mobile/app/(hr)`): home, employees, add employee, attendance, approvals, departments, shifts, leave, reports, documents, document issue, organization chart, lifecycle, assets and more, plus the tab layout. Separate leadership routes exist for HR overview, recruitment, onboarding, payroll and employee detail. Their end-to-end accessibility from an HR Manager session was not verified on device.

## API and domain source

- Employee directory, detail, import/export, custom fields, contracts, lifecycle, compensation, transfers, training, performance, certificates, ID cards and private documents under `apps/web/src/app/api/v1/school/employees` and `hr`.
- Recruitment requisitions, candidates, interviews, offers and onboarding under `/api/v1/school/hr`.
- Employee attendance, punches, shifts, corrections, policies, devices, periods and exports under `/api/v1/school/attendance`.
- Leave types, policies, balances, accrual and applications under `/api/v1/school/leave`.
- Payroll runs, calculation, approval, posting, disbursement, advances, periods and payslips under `/api/v1/school/payroll` and employee self-service routes.
- Domain coverage exists in `packages/hrms/tests/hrms-core.test.ts` and `packages/payroll/tests/payroll.test.ts`.

## Verification boundary

The automated evidence and blocked runtime work are recorded in [TEST-RESULTS.md](./TEST-RESULTS.md). No production data, employee records, messages or payments were used.
