# Phase 4 · Paid storage packs

The [storage allowance](phase-3-storage-controls.md) now includes paid packs on an active subscription. Each GiB adds 1,073,741,824 bytes. Rates and pack sizes are set by the platform operator. No default prices or live payment settings are included.

## Configuration

Apply the [database migration](../../packages/database/prisma/migrations/20270519000000_school_paid_storage/migration.sql) through the existing Prisma migration process before installing this version of the app. Regenerate the Prisma client with the updated schema. The migration leaves existing add-ons without a storage size.

1. Open **Admin → Billing → Add-ons**. Set the code, description, currency, cycle, price in minor units and GiB per pack. Leave GiB blank for ordinary add-ons. Each published storage pack becomes available to eligible schools in the same currency.
2. For recurring storage, use **Admin → Subscriptions → Configure recurring add-on**. Enter the code and quantity. The currency and cycle must match the subscription. Changes apply to future invoices. Set quantity to zero to stop future charges. Retiring a code stops new sales and assignments. Remove existing assignments separately.
3. For a one-time purchase, an authorized school user opens **Billing → Buy extra storage**, chooses a pack and quantity, reviews the total including configured tax, confirms the invoice and pays through the existing checkout. A school needs both billing view and payment permissions to order. Mobile shows active packs and their end times. Purchasing is available on the web.
4. The checkout retains the existing Razorpay test-mode restriction. An authorized, captured manual payment can also settle an invoice. No automatic debit is created.

## Payment and downgrade rules

- The server recalculates the amount from the catalog and the school's tax settings. A changed total requires a fresh confirmation. The invoice records the purchased GiB, unit price and quantity. A repeated request reuses the original invoice. A matching open order can be resumed.
- Only fully paid, issued invoices with corresponding captured allocations in the school and subscription currency count. Multiple captures on one invoice produce a single grant per pack. Repeated notifications never increment a stored quota.
- A one-time pack runs for one calendar cycle starting at full capture. Another purchase adds a separate pack for its own period. A recurring pack runs for the exact activated subscription period. A prepaid renewal becomes effective when that period is activated. Neither pack type grants extra space on trials, pending payments or inactive subscriptions.
- A reversal or a requested, approved, processing or completed refund suspends the affected invoice's packs, including for a partial refund. A failed or cancelled refund allows qualifying payments to count again. These checks run when reading capacity and before storage growth.
- A pack is tied to the original subscription. A replacement subscription does not inherit it. Expiry, removal or a smaller plan may leave usage above the limit. Existing files remain available under normal access controls. New growth resumes once there is sufficient capacity.

## Focused verification

Use the isolated PostgreSQL fixture described in [Phase 2](phase-2-storage-quota.md) to exercise the invoice, payment, expiry and upload checks. Without `SCHOOL_STORAGE_QA_URL` the PostgreSQL test is skipped.

```sh
pnpm exec vitest run tests/qa/school-storage.integration.test.ts tests/qa/school-storage.test.ts apps/web/src/server/platform/school-storage-orders.test.ts apps/web/src/features/platform/school-storage-order.test.tsx apps/web/src/server/school/school-billing-gateway.service.test.ts
```
