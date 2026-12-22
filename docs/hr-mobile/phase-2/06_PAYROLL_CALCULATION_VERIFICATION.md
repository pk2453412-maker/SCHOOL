# 06 — Business Calculation Verification (Scenarios A–H)

Verified across BOTH **`apps/mobile/tests/hr-phase2-calculations.test.ts`** (8 tests) AND backend domain packages (**15/15 PASS**):
- `packages/hrms/tests/hrms-core.test.ts` (**8/8 PASS**)
- `packages/attendance/tests/attendance-and-leave-core.test.ts` (**4/4 PASS**)
- `packages/payroll/tests/payroll.test.ts` (**3/3 PASS**)

## Scenarios A–H Summary
| Scenario | Rule / Fixture | Expected | Observed | Status |
| --- | --- | --- | --- | --- |
| A — Leave Balance | 12 opening − 3 approved paid leave | `9d` (`900` hundredths) | `900` (`9d`) | **PASS** |
| B — Leave Cancellation | `9d` + `3d` restored | `12d` (`1200`) | `1200` (`12d`) | **PASS** |
| C — Rejected Leave | 10 opening, 2d rejected | `10d` (`1000`) | `1000` (`10d`) | **PASS** |
| D — Working Hours | 09:00→17:30 − 30m break (and overnight 22:00→06:30 − 30m) | `480m` (8h) | `480m` | **PASS** |
| E — Payroll Exact BigInt | ₹25,000 + ₹5,000 + ₹2,000 − ₹2,500 | Gross `₹32,000`, Net `₹29,500` | `3_200_000n` / `2_950_000n` | **PASS** |
| F — Duplicate Leave Approval | Repeated approval on same request ID | Deduct once (`9d`) | Deducted once (`900`) | **PASS** |
| G — Onboarding UUID Validation | Valid UUID accepted, malformed rejected | `true` / `false` | `true` / `false` | **PASS** |
| H — Duplicate Payroll Run Guard | Existing employee blocked from regular run | Blocked | Verified in both mobile unit & `@arclivo/payroll` | **PASS** |

## Backend Domain Guarantees Verified (`15/15 PASS`)
- `@arclivo/hrms`: Lifecycle & recruitment state machines, circular hierarchy rejection, BigInt compensation breakdown, AES-256-GCM bank encryption + masking, employee code formatting, duplicate detection, CSV/XLSX formula-injection neutralization.
- `@arclivo/attendance` + `@arclivo/leave`: Unmarked days excluded from percentage, overnight shift + break deduction + missing check-out protection, expiring tenant-scoped signed QR challenges, Attendance PDF (`%PDF-`), integer-hundredths leave accrual & self-approval guard.
- `@arclivo/payroll`: Mid-month salary revision proration without distortion, statutory unconfigured blocking, negative net pay flag, separation-of-duties approval, live bank transfer safety kill-switch, Payslip PDF (`%PDF`).
