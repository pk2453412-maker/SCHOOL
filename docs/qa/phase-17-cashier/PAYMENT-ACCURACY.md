# Phase 17 — Payment Accuracy & Financial Precision Verification

**Objective:** Verify BigInt minor-unit arithmetic, decimal parsing, FIFO invoice allocation, discounts/late-fee calculations, ledger totals, and double-entry integrity without floating-point rounding drift.

---

## 1. Arithmetic & Rules Audited

1. **Minor-Unit Money Storage & Parsing:**
   - Backend (`@arclivo/finance` -> `parseMinorUnits`) and Mobile (`apps/mobile/src/features/accountant/accountant-api.ts` -> `parseDecimalToMinorBigInt` / `minorToDecimalString`) parse currency strings into exact `bigint` minor units (paise/cents) without `parseFloat` arithmetic.
   - `parseDecimalToMinorBigInt("3000.50")` -> `300050n` -> `minorToDecimalString(300050n)` -> `"3000.50"`.
2. **FIFO Multi-Invoice Allocation (`computeMultiInvoiceAllocationsMinor` & `allocatePayment`):**
   - Verified on ₹2,000.00 collected against two ₹1,000.00 invoices (`inv-1`, `inv-2`): produces `100000n` (`1000.00`) to `inv-1` and `100000n` (`1000.00`) to `inv-2`, leaving `0n` excess advance.
3. **Unverified & Reversed Payment Isolation:**
   - Verified in `fees.service.ts` lines 774 (`collectOrRecordStudentFeePaymentInTx`) and 1660 (`getStudentFinancialLedger`): invoice `paymentAllocations` filter strictly by `{ where: { payment: { is: { status: "VERIFIED" } } } }`.
   - `PENDING_VERIFICATION` UPI/Cheque payments yield `totalCollectedMinor = "0"` and `totalOutstandingMinor = "500000"` on a ₹5,000 invoice until cleared (`verifyClaimedPayment`).
   - Reversed payments (`reverseVerifiedPayment`) set `FeePayment.status = "REVERSED"`, cancel the receipt (`cancelledAt` timestamp), delete/exclude allocation credits, and post a balanced reversal journal while preserving the original `FeePayment` record.
4. **Invoice Lifecycle Status with Credits + Payments:**
   - Repaired `verifyClaimedPayment` (`fees.service.ts`) so `settledMinor` sums both `feePaymentAllocation` AND `creditAllocation` records before transitioning an invoice to `PAID` vs `PARTIALLY_PAID`.

---

## 2. Automated Verification Results

| Package / Test File | Checks Covered | Result |
| :--- | :--- | :--- |
| `@arclivo/finance` (`packages/finance/tests/finance.test.ts`) | Minor unit parsing, installment schedules, discount caps, late fee calculation, CSV sanitization | **5 passed / 5 total** (`PASS`) |
| `tests/phase21/phase17-cashier-backend.test.ts` | Decimal precision (`3000.50`), pending UPI non-deduction (`0` collected / `500000` outstanding), dual-control refund, reversal preservation | **3 passed / 3 total** (`PASS`) |
| `apps/mobile/tests/accountant-workspace.test.ts` | Mobile money helpers (`parseDecimalToMinorBigInt`, `formatMinorMoney`, `INR` formatting, capability routing) | **7 passed / 7 total** (`PASS`) |
| Live PostgreSQL multi-installment / historical session accuracy | Real DB persistence across sessions and tax rounding | **BLOCKED** (Docker/PostgreSQL unavailable) |
