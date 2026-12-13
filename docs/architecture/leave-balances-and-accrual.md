# Leave Balances, Integer Ledger & Cycle Accrual

- **Zero Floating-Point Drift**: Balances and request durations store exact integer hundredths (`1 day = 100`, `half day = 50`) matching `computeAvailableLeaveHundredths = opening + accrued + carryForward + adjusted - used - pendingReserved - expired`.
- **Two-Phase Reservation & Deduction**:
  1. On paid leave submission, `pendingReservedHundredths` increases and `RESERVE` is appended to `leave_balance_transactions`.
  2. On final approval, `DEDUCT` converts reservation into `usedHundredths`. Rejections, withdrawals, and approved cancellations write `RESTORE` ledger transactions.
- **Concurrency & Idempotency**: Balance mutations acquire PostgreSQL transaction advisory locks (`pg_advisory_xact_lock`) keyed by `(schoolId, employeeId, leaveTypeId)` and enforce unique `(schoolId, idempotencyKey)` constraints so double submits or repeated monthly accruals never double-credit or overdraw balances.
