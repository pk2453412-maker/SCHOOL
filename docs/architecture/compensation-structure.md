# Compensation Structure Architecture (Pre-Payroll Phase 18 Foundation)

Compensation tables (`salary_structures`, `employee_compensations`) store **configuration only** for Phase 18:

- All monetary values are validated as decimal integer minor units (`/^\d{1,15}$/`) and aggregated via JavaScript `BigInt` inside `calculateCompensationBreakdownMinor` with zero floating-point arithmetic.
- Every revision closes any prior open-ended active period cleanly and rejects overlapping effective periods via `hasOverlappingCompensationPeriod` plus PostgreSQL `emp_comp_one_active`.
- Estimated salary totals are explicitly differentiated from payroll runs, statutory tax rates, and payslips (implemented in Phase 21).
