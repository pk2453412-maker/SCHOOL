# HR workspace

## Screens

- Existing `app/(leadership)/hr.tsx`: HR workforce and reports.
- Existing `app/(leadership)/employees/[id].tsx`: employee profile.
- New `app/(leadership)/hr-onboarding.tsx`: onboarding summary from `GET /api/v1/school/hr/onboarding`.
- New `app/(leadership)/hr-recruitment.tsx`: `GET /api/v1/school/hr/recruitment/dashboard`, `/requisitions`, `/candidates`.
- New `app/(leadership)/payroll.tsx`: payroll periods, runs, review/approve actions and payslip generation. Salary disbursement remains on the web ERP; no real disbursement was triggered.
- Existing people/reports routes cover directory and HR reporting.

## Authorization

Routes are gated as follows:

- Payroll: `school.payroll.view`.
- Recruitment/onboarding: `school.hr.view`.
- Employee management links remain permission-scoped in `route-policy.ts`.

## Remaining

Employee create/edit forms, onboarding task updates, requisition creation, document issuance controls, and connected HR/payroll workflow evidence.
