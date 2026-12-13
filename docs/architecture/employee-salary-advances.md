# Employee Salary Advances, Loans & Adjustments (Phase 21)

## 1. Salary Advances & Employee Loans (`SalaryAdvance`, `EmployeeLoan`)

Implemented in `packages/payroll/src/advances/index.ts` (`computeSafePeriodRecovery`) and `apps/web/src/server/payroll/payroll.service.ts` (`createOrDisburseSalaryAdvance`):
- An advance/loan request is distinct from approval and actual disbursement (`approvalStatus`, `disbursedAt`, `postedJournalId`). Requests never auto-credit cash or auto-deduct wages before disbursement.
- Approved & disbursed advances post `Debit: 1200 Advances to Employees`, `Credit: Cash / Bank`.
- Scheduled payroll recovery (`SalaryAdvanceRecovery`, `EmployeeLoanRepayment`) verifies:
  1. `approvalStatus === "APPROVED"` and `isDisbursed === true`.
  2. Recovery has not already been applied in the target `PayrollPeriod` (`alreadyRecoveredThisPeriod`).
  3. Recovery amount is deterministically capped at `min(scheduledMonthlyRecoveryMinor, remainingPrincipalMinor)` so total recoveries can never push principal negative.
- Balances advance recovery upon `postPayrollRunToAccounting` (updating `recoveredMinor` atomically inside the GL posting transaction and crediting `1200 Advances to Employees` on the payroll journal).

## 2. Payroll Adjustments (`PayrollAdjustment`)

- Supports documented `BONUS`, `INCENTIVE`, `ARREARS`, `REIMBURSEMENT`, `OVERTIME`, `SALARY_CORRECTION`, and `RECOVERY` adjustments linked to `PayrollPeriod` and `Employee`.
- Requires approval (`status: "APPROVED"`) and reason metadata before `createAndCalculatePayrollRun` includes the adjustment and links `appliedRunId` so finalized payroll totals cannot be arbitrarily edited in-place.
- Historical salary revisions after an already-approved payroll run trigger subsequent adjustment entries rather than mutating locked `PayrollEmployeeSnapshot` records.
