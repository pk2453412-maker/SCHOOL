# SaaS billing foundation

## Status

This remains a partial billing foundation and must not be used to collect
money or grant production entitlements. The only persisted billing capability
is a platform-managed plan catalog with immutable plan versions. There are no
subscriptions, invoices, payment records, webhook inbox, entitlements, or
customer-facing billing workflows.

SaaS billing is distinct from school student-fee collection.

## Implemented package

`@arclivo/billing` provides pure, reusable functions and schemas for:

- Parsing and formatting non-negative minor-unit amounts without floating point.
  The value is bounded to PostgreSQL signed `BIGINT`; serialize `bigint` values
  to strings at JSON boundaries. Monetary results carry an explicit
  three-letter uppercase currency code, and mixed-currency totals are rejected.
- Decimal-to-minor conversion accepts an explicitly supplied scale from zero
  through six digits. There is no ISO currency registry yet; callers must not
  guess a currency's fraction digits or treat the syntax check as currency
  validation.
- Fixed per-cycle, per-student-per-month, and hybrid plan arithmetic, plus
  recurring add-on subtotals. The calculator requires an explicit measured
  student count for student-based pricing. It does not derive billable usage
  from membership records or any unimplemented student data.
- Calendar billing cycles (monthly, quarterly, half-yearly, yearly) with
  anchor-based month-end clamping. Returned periods use UTC instants and an
  exclusive end. School-timezone billing and custom contractual periods are
  not implemented.
- Fixed and percentage discount arithmetic uses integer basis points,
  half-up rounding, and a cap at the eligible subtotal. This does not implement
  coupon eligibility, redemption, stacking, or concurrency control.
- Draft invoice arithmetic validates non-empty line descriptions, positive
  integer quantities, matching currencies, and PostgreSQL `BIGINT` bounds, then
  calculates discount and configured generic tax totals. It does not issue,
  persist, number, or snapshot invoices.
- Proration returns a charge or credit from the remaining fraction of a
  supplied UTC period, rounded half-up to a minor unit (ties away from zero
  when representing a credit). It is not connected to a subscription-change
  workflow or credit-note ledger.
- Trial-period arithmetic calculates a configurable UTC duration with an
  exclusive end. Trial creation, eligibility, extension, conversion, and
  expiration workflows are not implemented.
- Refund arithmetic validates a requested amount against captured funds after
  completed and already-reserved refunds. This is only a preflight calculation;
  reservations are not persisted or concurrency-safe and no gateway refund is
  issued.
- Generic inclusive/exclusive percentage-tax arithmetic works only from
  explicitly supplied tax components. It does not configure or determine
  applicable GST treatment, supplier/customer tax status, exemptions, or
  compliant invoice wording. Exclusive components round half-up independently;
  inclusive component allocation uses largest remainders with a stable
  code-point key tie-break so component totals equal the inclusive tax.
- Usage-capacity evaluation includes known used/reserved quantities and fails
  closed when a limited resource's usage is unknown. This is an advisory pure
  check; no database reservation/commit/release or concurrency protection is
  implemented.
- MRR/ARR helpers normalize immutable recurring price snapshots and group by
  currency. MRR includes only `ACTIVE` recurring snapshots; trials, delinquent
  states, one-time charges, and taxes are excluded. Each cycle amount is
  normalized to the nearest minor unit using half-up rounding, then ARR is
  twelve times that MRR. The helpers do not query or persist financial data.
- An explicit subscription transition policy. It is not persisted and is not
  wired to any subscription service.
- Razorpay Checkout and webhook HMAC-SHA256 verification helpers. Checkout
  verification must receive the order ID loaded from the server's stored
  payment attempt, not a client-supplied order ID. Webhook verification must
  receive the exact raw body bytes before parsing.

Pricing functions do not create invoices or make entitlement decisions. An
authorized server service must provide trusted plan data, a supported currency
precision, and any usage snapshot.

## Persisted plan catalog

The database migration `20261210000100_billing_plan_catalog` adds a
platform-only `SubscriptionPlan` and immutable `PlanVersion` catalog. Platform
API writes validate version configuration with strict Zod schemas; money,
limits, and storage are persisted as integer strings in JSONB so JSON responses
do not lose precision. Publishing changes only the plan's active-version
pointer. It does not modify existing subscriptions (subscription persistence is
not yet implemented). A database trigger rejects updates and deletes to
version rows.

The platform API is `/api/platform/billing/plans` (`GET`, `POST`) and
`/api/platform/billing/plans/:planId/versions` (`POST`). It uses verified
platform sessions, the platform transaction context, distinct plan view/create/
publish permissions, registered feature keys, and platform audit events.
Future-dated activation, plan metadata edits, and archive operations are
rejected or unavailable; publishing applies immediately to new catalog reads.
The plan page is a permission-gated catalog view, not a full plan builder.

Development seeding may create three labeled, `DRAFT` plan examples only when
both `NODE_ENV=development` and `ALLOW_DEVELOPMENT_SEED=true`. Prices are INR
minor units and storage allowances use binary GiB (1 GiB = 1,073,741,824
bytes). Demo plans include no feature entitlements and are not public or
commercial offers.

## Razorpay research and limits

The official Node integration guide documents server-created Orders, amounts in
integer currency subunits, and Checkout signature construction from
`order_id|razorpay_payment_id` using the server-side key secret. The official
webhook documentation requires HMAC-SHA256 over the exact raw body and
identifies duplicate deliveries with `x-razorpay-event-id`.

The official Node SDK repository currently reports package version `2.9.8`
when inspected. Its package metadata does not declare a Node `engines` range.
No SDK has been added and SDK/runtime compatibility has not been tested; there
is no payment order creation, Checkout integration, provider API fetch, or live
or test-mode transaction in this repository.

- [Razorpay Node integration guide](https://razorpay.com/docs/payments/server-integration/nodejs/integration-steps/)
- [Razorpay Orders API](https://razorpay.com/docs/api/orders/)
- [Razorpay webhook verification, idempotency, and event order](https://razorpay.com/docs/webhooks/validate-test/)
- [Razorpay order webhook events](https://razorpay.com/docs/webhooks/orders/)
- [Official Razorpay Node SDK package metadata](https://raw.githubusercontent.com/razorpay/razorpay-node/master/package.json)

The webhook helper alone does not provide durable acceptance, event-ID
deduplication, asynchronous processing, payment/order reconciliation, or
transactional invoice settlement. Recurring payments are not enabled.

## Not implemented

- Subscription, invoice, payment, refund, tax, or usage database models and
  their associated tenant-safe financial references.
- Full plan builder/edit/archive interface, negotiated contracts, add-ons,
  subscription/trial workflows, renewals, grace periods, upgrades, or downgrades.
- Razorpay Orders API calls, Checkout UI, a public webhook route, durable inbox,
  payment state transitions, or provider reconciliation.
- Invoice issuance/numbering, tax/GST configuration, PDF generation, manual
  payments, payment allocations, gateway refunds, credit notes, and receipts.
- Subscription-aware feature entitlement or atomic usage reservations.
- Billing workers, reminders, email delivery, persisted revenue reporting, or
  school billing interfaces. No financial metrics are reported.

Plan data is not connected to entitlement resolution and does not enable any
feature. No live or test payment is initiated.

## Phase 8 lifecycle foundation

The expanded Prisma schema now includes subscription, invoice, invoice item,
payment, allocation, manual-payment, refund, credit-note, webhook inbox,
coupon, usage-counter, and usage-reservation records. The second migration
adds tenant RLS, append-only financial deletion protection, issued-invoice
snapshot mutation protection, and billing permissions. These SQL objects have
not been applied or tested against PostgreSQL.

Server services provide fixed-price subscription creation, invoice numbering/
creation/issuance, manual-payment recording and independent verification,
refund requests and independent approval, bounded real-data analytics, and
advisory-lock-based usage reservation/commit/release. Per-student, hybrid,
renewal, downgrade, coupon redemption, GST determination, PDF, Razorpay
settlement, and recurring mandate workflows remain unavailable.

The public Razorpay webhook route verifies exact raw-body HMAC signatures.
It does not accept events durably or mutate financial records until a
dedicated durable inbox and verified provider reconciliation workflow exist.

## Verification

Focused package tests cover integer arithmetic, calendar anchors, subscription
transitions, discounts, generic tax arithmetic, invoice draft calculations,
refund balance validation, trial periods, proration, usage checks, snapshot
revenue normalization, and signature verification. In this environment they
ran with the available Vitest 5.0.5 CLI and passed 15 tests. The package's
declared Vitest range and normal workspace dependency graph are not installed,
so validation under the declared toolchain remains pending.

Type-checking is blocked by missing workspace dependencies (including Zod);
lint is blocked because ESLint is unavailable. No PostgreSQL migration, RLS
test, payment gateway call, or production configuration has been performed.
