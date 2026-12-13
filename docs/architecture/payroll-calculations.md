# Deterministic Payroll Calculations & Proration (Phase 21)

## 1. Eligibility & Effective-Dated Segmentation (`selectEffectiveCompensationWindows`)

`packages/payroll/src/salary-structures/index.ts` partitions a `PayrollPeriod` (`startDate`..`endDate`) into exact calendar-day segments matching:
- Employee `joiningDate` (mid-month joiners accrue earnings strictly from joining date onward) and employment end date (mid-month resignations/exits stop at exit date).
- Mid-period `EmployeeCompensation` revisions (e.g. a promotion or allowance increment effective mid-month computes segment 1 on the prior structure and segment 2 on the revised structure without overwriting prior period history).

## 2. Attendance Proration Without Double Deduction (`evaluateAttendanceSnapshotForPayroll`)

Supports configurable proration denominators (`CALENDAR_DAYS`, `SCHEDULED_WORKING_DAYS`, `FIXED_CONTRACTUAL`):
- **Paid Leave Inclusion**: Approved paid leaves and weekly offs/holidays are included inside payable units so employees on paid leave are never excluded or underpaid.
- **Unpaid Leave Protection**: Unpaid leave reduces payable numerator days during prorated gross calculation (`payableUnits / denominatorUnits` via `multiplyRatioRoundHalfUp`), and is NOT deducted a second time inside employee deductions.
- **Late-Arrival Safety**: Late check-in counts do not generate arbitrary wage penalties.
- **Blocking Exceptions**: Unfinalized attendance snapshots or `unresolvedExceptionsCount > 0` emit review flags blocking unauthorized finalization.

## 3. Gross, Deductions, Net Pay & Employer Costs (`calculatePayrollEntry`)

- **Earnings**: Segment-prorated `BASIC`, `HRA`, `TRAVEL`, `SPECIAL`, plus approved `OVERTIME`, `BONUS`, `INCENTIVES`, `ARREARS`, and `REIMBURSEMENT` adjustments.
- **Employee Deductions**: Configured statutory employee shares (when reviewed rules exist), income tax withholding, and capped salary advance / loan recoveries.
- **Net Pay Floor Flagging**: Computes `Net = Gross - Employee Deductions`. If deductions exceed gross pay, `calculatePayrollEntry` never hides or silently clamps negative net pay to zero—it sets status `REVIEW_REQUIRED` and flags `NEGATIVE_NET_PAY`.
- **Employer Contributions Separate**: Employer statutory contributions are computed and stored separately (`employerContributionMinor`, `isEmployerCost: true`) and never subtracted from employee net pay.
