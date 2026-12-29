# Phase 3 school storage controls

## Set one school's allowance

1. In Super Admin, open Schools, select a school, then open Custom plan → School storage. The summary shows current usage and the saved effective limit. Expand the section for a live preview of the draft.
2. Leave **Custom base** empty to inherit the published plan limit. Enter a whole number of GiB to replace the base for this school. Zero allows no growth unless a bonus adds capacity.
3. For a temporary grant, enter **Bonus storage** and **Bonus through**. The selected date is inclusive in UTC. Clear the bonus to remove it. The restore button clears both overrides.
4. Open Review, check the old and proposed totals, enter the reason, confirm and save. A later role-only or pricing-only edit preserves the school's storage settings. A concurrent edit requires reloading the current version.

For example, with 10 GiB included, a 15 GiB custom base and a 5 GiB bonus, the effective limit is 20 GiB. It returns to 15 GiB after expiry. Restoring the plan limit returns it to 10 GiB. No amount is added to an invoice.

## Owner views

- Web and installed PWA show the storage widget on supported dashboards and the full breakdown under Billing → School storage. The direct link is `/portal/billing#storage`.
- Mobile shows a summary on the owner home screen. Open More → Subscription & Plan for the breakdown. Pull to refresh. The active billing query also refreshes every minute.
- File totals cover active and in-progress assets across all branches. Available space subtracts both those bytes and live reservations. The warning thresholds are 80%, 90%, 95% and full. Existing files remain intact after a reduction or expiry.

## Rules and verification

The custom plan requires `platform.schools.features.manage`. Storage details require `platform.subscriptions.view` and editing additionally requires `platform.subscriptions.manage`. The owner breakdown uses `school.billing.view` and derives the school from the authenticated session.

The versioned `school_access_plans.selection.storage` object holds one base override and one dated bonus per school. The server validates it separately from access selections and records both versions of the terms in the plan audit event. This uses the existing school access plan table and needs no new migration. A subscription outside its valid period still prevents growth. A school without a subscription history can receive a finite custom base. A bonus alone leaves an unlimited base unlimited.

Run the existing [Phase 2 checks](phase-2-storage-quota.md) with the local QA database to verify storage persistence, expiry, tenant boundaries, concurrent writes and rollback. Additional checks are available with the following commands.

```powershell
pnpm exec vitest run apps/web/src/features/platform/school-plan-builder.test.tsx apps/web/src/server/platform/school-plan-storage.test.ts apps/web/src/server/school/website-entitlements.test.ts
pnpm --dir apps/mobile test tests/phase02-school-owner.test.tsx tests/phase24-owner-enhancements.test.tsx
```

Paid packs, invoicing changes and automatic renewals belong to Phase 4.
