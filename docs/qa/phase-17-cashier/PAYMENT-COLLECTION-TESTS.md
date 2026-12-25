# Phase 17 — Payment Collection Tests

**Test Suites Executed:**
- `tests/phase21/phase17-cashier-backend.test.ts` (against `tests/phase21/db-mock.ts` in-memory PostgreSQL/Prisma simulation)
- `tests/qa/phase17-cashier-web.test.tsx` (React 19 + jsdom Web UI test)
- `apps/mobile/tests/phase17-cashier-mobile.test.tsx` (React Native Web + jsdom Mobile UI test)
- Live PostgreSQL + browser gateway checkout: **BLOCKED** (Docker/PostgreSQL service down; real Razorpay/Cashfree credentials intentionally excluded).

---

## Executed Test Cases

| Case ID | Scenario | Method / Flow | Expected Outcome | Observed Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PAY-COL-01** | Counter CASH full/partial collection with decimal paise (`3000.50`) | Backend `collectStudentFeePayment` | Recorded as `VERIFIED`, `amountMinor === "300050"`, immediate receipt issued, student outstanding drops from `800000` to `499950` | Exact match (`VERIFIED`, `"300050"`, `"499950"`) | **PASS** |
| **PAY-COL-02** | Repeated submission / duplicate tap with identical `idempotencyKey` | Backend `collectStudentFeePayment` (`cash-idem-001`) | Returns existing payment row (`allocPlan: null`) without creating a duplicate `FeePayment` or deducting balance twice | `duplicate.payment.id === cash.payment.id`, `allocPlan === null`, balance stays `499950` | **PASS** |
| **PAY-COL-03** | Claimed UPI payment (`verifyImmediately: false`) | Backend `collectStudentFeePayment` | Recorded as `PENDING_VERIFICATION`, `receipt: null`, outstanding remains `500000`, `totalCollectedMinor` stays `"0"` | Exact match (`PENDING_VERIFICATION`, `null`, `"0"`, `"500000"`) | **PASS** |
| **PAY-COL-04** | Bounced cheque flow (`RECEIVED -> DEPOSITED -> RETURNED`) & re-verify prevention | Backend `verifyClaimedPayment` | Transitions payment status to `FAILED`; subsequent `verifyClaimedPayment()` throws `409 PAYMENT_NOT_VERIFIABLE` | Rejects with `/Cannot verify a failed payment/i`; status remains `FAILED` | **PASS** |
| **PAY-COL-05** | Mobile CHEQUE collection + FIFO allocation across multiple unpaid invoices (`inv-1`: ₹1,000, `inv-2`: ₹1,000, paid ₹2,000) | Mobile `CollectFeeScreen` | Enables Cheque fields (`445566`, `SBI Main`), sends `verifyImmediately: false`, and generates FIFO allocations `[{ inv-1, 1000.00 }, { inv-2, 1000.00 }]` | Verified intercepted `POST /api/v1/school/fees/payments` JSON body | **PASS** |
| **PAY-COL-06** | Web `FeeCollectionDesk` student search, ledger render & `Verify & Issue Receipt` | Web `FeeCollectionDesk` (`tests/qa/phase17-cashier-web.test.tsx`) | Searches student, displays ledger (`REC-001`, `₹1,200`), triggers `POST /api/v1/school/fees/payments/pay-2/verify` on pending UPI | `POST .../verify` called once, component renders without errors | **PASS** |
| **PAY-COL-07** | Invalid / zero amounts, negative inputs, cross-branch unauthorized collection | Static / Unit helper + service inspection | Rejects `<= 0` amounts (`parseDecimalToMinorBigInt`), rejects unauthorized branch (`assertFinanceBranchAuthorized`) | Verified helper behavior + route guards; live HTTP 400/403 check **BLOCKED** | **PARTIALLY VERIFIED** |
| **PAY-COL-08** | Live Razorpay / Cashfree sandbox webhook callback & interrupted network recovery | `/api/v1/webhooks/payments/*` | Signed webhook marks `PaymentOrder` / `FeePayment` verified once | Signature verifier (`school-billing-gateway.service.test.ts` 2/2 PASS); live webhook E2E **BLOCKED** | **PARTIALLY VERIFIED** |
