# Payroll Data Privacy & Access Control (Phase 21)

## 1. Strict Compensation Confidentiality

Employee salary details, deductions, loan balances, and bank details are treated as highly confidential tenant data:
- **Ordinary Dashboards & Search**: Aggregate salary totals appear only when the actor explicitly holds `school.finance.dashboard.view` or `school.payroll.view`. Individual employee salaries never appear in general student, academic, or attendance dashboards.
- **Role Restrictions**: Regular teachers (`TEACHER`, `CLASS_TEACHER`) do not hold `school.payroll.calculate`, `school.payroll.approve`, `school.payroll.disburse`, or school-wide `school.payroll.view` (`OWN` scope only via `EmployeeAccountLink`).
- **Self-Service Payslip Enforcement**: `listAuthorizedPayslips` (`apps/web/src/server/payroll/payroll.service.ts`) checks `scope.accessMode === "SELF_EMPLOYEE"` and filters `Payslip.employeeId = scope.linkedEmployeeId`, preventing horizontal privilege escalation (`Employee A` viewing `Employee B`'s payslip).

## 2. Private VPS Storage & Snapshot Integrity

- Generated PDF payslips and bank batch export files are stored inside private VPS storage directories (`@arclivo/storage`, `PayrollPrivateBucket = "payslips" | "disbursements" | "exports"`), never public CDN or `public/` folders.
- `Payslip` rows enforce a PostgreSQL immutability trigger (`prevent_payslip_mutation`) protecting `snapshotHash`, `snapshot`, `payslipNumber`, and `storageKey` after issuance; corrections require incrementing version issuance rather than overwriting historical slips.

## 3. Separation of Duties & Live Disbursement Gate

- `approvePayrollRun` prevents a payroll preparer from reviewing or approving their own calculation, and prevents the reviewer from executing final executive approval.
- Live external bank transfers remain disabled (`PAYROLL_BANK_EXECUTION_ENABLED="false"`). Unmasked raw banking credentials or bulk account PINs are never persisted or serialized into BullMQ job payloads (`apps/worker/src/index.ts`).
