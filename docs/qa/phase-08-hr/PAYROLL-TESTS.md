# Payroll tests

`pnpm --filter @arclivo/payroll test` passed 3/3 domain tests. Coverage includes effective compensation windows and proration, configured/unconfigured statutory review, attendance snapshots, duplicate-run protections, recovery and synthetic payslip PDF behavior.

`packages/hrms/tests/hrms-core.test.ts` passed 8/8 HRMS domain tests. These are deterministic unit tests, not payroll database integration.

Payroll run persistence, approval, accounting posting, disbursement, salary-advance recovery, bank export and employee downloads were not tested against PostgreSQL or a payment sandbox. No real payment was made.
