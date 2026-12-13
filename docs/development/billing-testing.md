# Billing foundation testing

Run the focused billing package tests with:

```powershell
pnpm --filter @arclivo/billing test
```

They exercise exact minor-unit conversion, currency-safe fixed/per-student/
hybrid arithmetic, add-on totals, UTC calendar periods, allowed subscription
transitions, discounts, generic tax arithmetic, proration, fail-closed usage
checks, invoice draft totals, refund balance calculations, trial-period
arithmetic, snapshot MRR/ARR normalization, Razorpay signature helpers with
local test secrets, and strict plan-catalog input validation. These tests do
not contact Razorpay or establish that a payment was collected. Tax tests
validate arithmetic only; they do not determine applicable GST treatment.
Refund checks are not concurrency-safe reservations.

When workspace dependencies are installed, also run:

```powershell
pnpm --filter @arclivo/billing typecheck
pnpm --filter @arclivo/billing lint
```

The plan catalog migration and authenticated platform APIs require a
disposable PostgreSQL environment with `arclivo_migrator`, the actual
non-owner `arclivo_app` runtime login, and a verified platform membership.
Run `pnpm db:validate`, `pnpm db:generate`, and the database integration tests
after configuring those isolated dependencies. Verify that `arclivo_app`
cannot read or write catalog rows outside `withPlatformTransaction`, cannot
update/delete plan versions, and cannot activate plans without the specific
platform permission.

Subscription, invoice, payment, webhook, reconciliation, refund, and usage
reservation persistence are not implemented. Do not use production
credentials or initiate real charges while developing this foundation.
