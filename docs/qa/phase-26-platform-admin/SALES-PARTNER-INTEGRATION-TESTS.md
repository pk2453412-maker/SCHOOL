# Phase 26 — Sales Partner Integration & Platform Admin Oversight Tests

**Status:** **SUPPORTED** (`apps/web/src/app/(platform)/admin/sales/**`, `apps/web/src/server/marketing/sales-partner-admin.service.ts`, `sales-partner-application.service.ts`, `sales-partner-support.service.ts`, `sales-partner-targets.service.ts`, `apps/web/src/features/sales/**`)

---

## 1. Audited Integration & Oversight Capabilities

- **Authorized Partner Directory (`/admin/sales/partners`):** Lists Sales Partners with `partnerId`, territory, active `SALES_EXECUTIVE` platform role assignment state, and attributed school count (`public.sales_partner_attributed_school_count`), gated by `platform.sales.leads.assign`.
- **Partner Application Review (`/admin/sales/partners/applications`):** Review workflow (`SUBMITTED -> UNDER_REVIEW / INFORMATION_REQUIRED -> APPROVED / REJECTED`), explicitly stating and enforcing that approving an application does not automatically grant `SALES_EXECUTIVE` platform access (role assignment stays in `/platform/roles` with 2FA Admin authority).
- **Partner Targets, Commissions, Withdrawals, Payout Batches & Disputes (`/admin/sales/partners/targets`, `/admin/sales/partners/support`, `/admin/commissions`, `/admin/withdrawals`, `/admin/payouts/batches`, `/admin/commissions/disputes`):** Admin reviews attributed-school targets, bonus programs, verified payout destinations, manual payout state machines (`APPROVED -> PROCESSING -> PAID/FAILED/UNKNOWN`), and partner financial disputes with separation-of-duties ledger adjustments.
- **Dashboard Metric Integration (`/admin/page.tsx`):** Fixed `"Active sales partners"` metric card (`P26-BUG-04`) to navigate directly to `/admin/sales/partners` when `dashboard.access.sales` (`platform.sales.leads.assign`) is granted.

---

## 2. Automated Verification

- `apps/web/src/server/marketing/sales-partner-support.test.ts` (**4/4 PASS**)
- `apps/web/src/server/marketing/sales-partner-quick-lead.test.ts` (**2/2 PASS**)
- `apps/web/src/features/platform/phase26-platform-admin-web.test.tsx`: Verified `SALES_EXECUTIVE` permission set cannot access `/admin/billing`, `/admin/schools/new`, `/admin/system/backups`, or `/admin/mobile-apps/releases`, and verified SSR page permission guards on Admin partner finance pages (`P26-BUG-03`).
- Live multi-partner PostgreSQL commission attribution & withdrawal E2E flows remain `BLOCKED` due to PostgreSQL (`:55432`) being offline on this host.
