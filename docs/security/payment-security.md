# Payment security boundary

## Current implementation

No payment is collected or recorded by this application. The billing package
contains only server-side Razorpay Checkout and webhook HMAC verification
helpers. There is no payment SDK client, order creation, Checkout callback
route, webhook endpoint, durable event inbox, reconciliation job, payment
allocation, or refund workflow.

The platform plan catalog does not grant feature access or activate
subscriptions. Payment and recurring billing environment flags remain false by
default and are not consumed by a payment implementation.

## Required controls before any payment feature

- Calculate payable amounts from immutable database snapshots on the server.
- Verify provider signatures using server-held secrets and the exact raw
  webhook body.
- Resolve webhook ownership through internal order/payment mappings; never
  trust school IDs from provider metadata.
- Re-fetch or reconcile provider state before treating payment as captured.
- Deduplicate event IDs and make invoice settlement and allocations
  transactionally idempotent.
- Keep secrets server-only; never store card numbers, CVV, UPI PINs, or raw
  payment credentials.
- Use a restricted runtime role, platform authorization, tenant-safe
  references, and PostgreSQL RLS.
- Keep refunds pending until provider completion is verified; independently
  authorize high-risk refund approvals.
- Do not enable recurring mandates without explicit customer consent and
  provider-tested lifecycle handling.
- Use Razorpay test mode during development and never create live charges or
  refunds without explicit authorization.

These are implementation requirements, not a claim that the listed controls
have been tested or that payment processing is production-ready.
