# Employee Payroll Engine Architecture (Phase 21)

## 1. Cross-Phase Integration

`packages/payroll` and `apps/web/src/server/payroll/payroll.service.ts` consume existing models without duplicating HR or attendance master data:
- **Employee & Compensation History (Phase 18)**: `Employee`, `SalaryStructure`, and effective-dated `EmployeeCompensation` (`effectiveFrom`, `effectiveTo`, `componentsSnapshot`).
- **Attendance Snapshots & Leave (Phase 20)**: Finalized `PayrollAttendanceSnapshot` records (`presentDaysHundredths`, `paidLeaveHundredths`, `unpaidLeaveHundredths`, `weeklyOffDays`, `holidayDays`, `scheduledWorkingDays`, `unresolvedExceptionsCount`).
- **Double-Entry Accounting (Phase 21)**: Approved payroll runs post balanced accruals (`Debit: 5010 Staff Salaries & Benefits Expense`, `Credit: 2100 Employee Salary Payable`, `2110 Statutory & Tax Payable`, `1200 Advances to Employees`).

## 2. Period & Run Lifecycle State Machine

`PayrollPeriod` and `PayrollRun` enforce explicit state transitions (`PayrollRunStatus`):
```text
DRAFT -> CALCULATING -> REVIEW_REQUIRED / PENDING_APPROVAL -> APPROVED -> POSTED -> PARTIALLY_PAID / PAID (or FAILED / CANCELLED)
```
- **Duplicate Run Defense**: Multiple overlapping `REGULAR` runs for the same employee inside the same `PayrollPeriod` are blocked (`assertNoDuplicateRegularEmployeeRun`); post-approval edits require a controlled `ADJUSTMENT` run.
- **Snapshot Binding**: Every run computes an immutable SHA-256 `snapshotHash` and saves `PayrollEmployeeSnapshot` rows preserving compensation version, attendance version, and statutory config version at calculation time.

## 3. Three-Way Separation of Duties & Payment Safety

- `approvePayrollRun` (`packages/payroll/src/approvals/index.ts`) enforces:
  1. `preparedByUserId !== reviewedByUserId`
  2. `preparedByUserId !== approvedByUserId`
  3. `reviewedByUserId !== approvedByUserId`
- Any unresolved blocking flag (`STATUTORY_RULES_UNCONFIGURED`, `UNRESOLVED_ATTENDANCE_EXCEPTIONS`, `NEGATIVE_NET_PAY`, `ATTENDANCE_NOT_FINALIZED`) places the run in `REVIEW_REQUIRED` and blocks `APPROVE`.
- Approval (`APPROVED`), GL recognition (`POSTED`), salary disbursement (`BANK_FILE_EXPORT` / `BANK_TRANSFER` / `CASH`), and private PDF `Payslip` issuance remain decoupled workflows.
- `PAYROLL_BANK_EXECUTION_ENABLED` defaults to `"false"`; generating an authorized bank batch CSV (`EXPORT_ONLY`) never marks employees `PAID` prematurely.
