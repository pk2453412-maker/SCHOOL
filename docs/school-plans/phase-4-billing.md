# School plans · Phase 4

Open **Super Admin → Schools → select a school → Custom plan → Pricing & subscription**. The existing Features, Roles, Staff duties and Review steps remain in place.

## Set an agreement

1. For a new subscription, choose a published plan and a supported billing cycle. Review the quote in the plan currency. Choose pending payment or a trial of 1–365 days. Demo schools support trials only.
2. Leave the custom amount blank for the quoted rate or enter a positive fixed total per cycle in major currency units. Taxes, coupons and add-ons are calculated on the invoice. Feature, seat and responsibility edits alone leave the agreed price unchanged.
3. Select access and review the total, changes and reason. Confirm and save. The plan and billing changes share a transaction. Stale plan versions, subscription timestamps, mismatched school IDs and changed quotes require a reload.
4. Use **Invoices & renewal** for invoicing. For a first payment, confirm the paid invoice in **Manage subscription & trial**. The billing service checks the school, subscription, period, currency, captured allocations and refunds. Saving the plan collects no payment.
5. For a current subscription, use **Stop renewal at period end** or clear it to resume renewal before the period ends. A rate change applies to the next unbilled period. Existing invoices retain their original amount. Resolve an outstanding renewal invoice before changing its pricing or scheduling cancellation.

Viewing billing requires subscription view access. Subscription edits additionally require subscription management. Negotiating a rate requires billing plan publication permission. The builder itself requires school feature management.

## Access across channels

Custom school plans use the selected feature and role set within the live subscription. Pending payment can store selections in advance. Outside a valid trial, paid period or grace period, a school with a subscription retains only the owner role and no selected features. Schools that have never subscribed retain their existing default eligibility.

The Mobile app feature also controls branded PWA releases. The web portal uses its own school permissions. A teacher or employee with library access can open the desk without changing their primary role. Foreground clients check access every minute and on reconnect or return. Server authorization applies on requests. An offline device can only receive changes once it reconnects.

## Verification

The isolated PostgreSQL test in `tests/qa/school-plan.integration.test.ts` runs under the restricted application role with fictional schools and rolls back. It covers a negotiated trial, stale edits, cancellation and restoration, pending payment, a captured test allocation, activation, renewal pricing and school isolation. Use the Phase 2 QA setup with the Phase 3 migrations. No additional Phase 4 database migration is required.

Run the mobile suite with `pnpm --dir apps/mobile test`. The web channel tests in `apps/web/src/server/platform/school-plan-channels.test.ts` mock sessions and PWA distribution. Device installation and live payment processing remain separate release checks.
