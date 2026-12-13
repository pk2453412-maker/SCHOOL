# Payment Webhook Security & Reconciliation (Phase 21)

## 1. Endpoint Binding & Raw-Body Signature Verification

Webhooks enter through `POST /api/v1/payment-webhooks/[provider]/[endpointId]` (`apps/web/src/app/api/v1/payment-webhooks/[provider]/[endpointId]/route.ts`) -> `handleSchoolPaymentWebhook` (`apps/web/src/server/finance/gateway.service.ts`):
- Reads raw request text (`req.text()`) before parsing JSON so HMAC-SHA256 digests are computed over the exact transmitted bytes.
- Looks up `PaymentGatewayAccount` strictly by `[endpointId, provider]`, resolving the tenant `schoolId` from verified DB configuration rather than trusting caller-supplied tenant IDs.
- Resolves secret from `FINANCE_WEBHOOK_SECRET_<endpointId>`, `RAZORPAY_SCHOOL_WEBHOOK_SECRET`, `CASHFREE_SCHOOL_WEBHOOK_SECRET`, or sandbox config ref, returning `401 INVALID_WEBHOOK_SIGNATURE` on mismatch using `timingSafeEqual`.

## 2. Idempotency, Replay Protection & Discrepancy Handling

- Inside `withTenantTransaction({ schoolId })`, `SchoolPaymentWebhookEvent` enforces composite uniqueness `[schoolId, provider, providerEventId]`. Duplicate deliveries return `{ duplicate: true }` with no duplicate payment or journal posting.
- `validateWebhookAgainstOrder` verifies matching `schoolId`, `merchantAccountId`, `currency`, and exact `amountMinor`. Mismatches mark the order `MISMATCH` and the webhook event `FAILED` without crediting invoices.

## 3. Out-of-Order & Concurrent Offline/Online Protection

- If a parent initiates hosted checkout (`PaymentOrder`), pays offline via cash before webhook confirmation arrives, and then the delayed `payment.captured` webhook reaches the server, `collectOrRecordStudentFeePaymentInTx` locks and inspects remaining open invoice balances:
  - Already settled invoices receive zero duplicate allocation.
  - Verified excess funds are parked automatically in `StudentCredit` (`2010 Student Advance Payments`), ready for future invoice credit allocation or authorized refund.
- `payment.failed` events mark the `PaymentOrder` `FAILED` without generating receipts or ledger postings.
