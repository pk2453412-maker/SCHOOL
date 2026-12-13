# Mobile Fees & Sandbox Payments Architecture

## Server-Authoritative Verification Workflow
1. Guardian selects a verified child with `can_access_fees = true` in `/(parent)/fees`.
2. Mobile loads issued invoices, credits, and verified payment history from `GET /api/v1/school/fees/students/[id]/ledger`.
3. Selecting **Pay Online** generates an idempotent payment order server-side via `POST /api/v1/school/payments/checkout` (`onlineCheckoutSchema` with `studentId`, `invoiceId`, `provider`, `idempotencyKey`).
4. Mobile opens the approved hosted checkout session using `expo-web-browser` (`openAuthSessionAsync(..., "arclivoschool://payments")`) — zero card numbers, CVVs, or UPI PINs ever touch mobile storage or app state.
5. Regardless of how the browser closes, mobile NEVER trusts client return URLs alone; it immediately calls `POST /api/v1/school/payments/verify` and refreshes `GET /api/v1/school/fees/students/[id]/ledger`.
6. Verified receipts open only via `GET /api/v1/school/fees/receipts/[id]/pdf` when backend status confirms settled payment.
7. Live Razorpay/Cashfree merchant credentials must be configured server-side (`apps/web`); development/testing must use sandbox provider modes and review Android/iOS billing policies before store release.
