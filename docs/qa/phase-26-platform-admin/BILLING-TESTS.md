# Phase 26 — Billing, Subscriptions & Partner Finance Tests

**Sources Inspected & Tested:**
- `packages/billing/**` (plan pricing models, proration, invoice totals, MRR/ARR calculations, Razorpay webhook signature verification, commission foundation)
- `apps/web/src/server/platform/platform-billing.service.ts`
- `apps/web/src/server/platform/platform-billing-catalog.service.ts`
- `apps/web/src/server/platform/company-finance.service.ts`
- `apps/web/src/app/(platform)/admin/billing/*`, `/admin/subscriptions`, `/admin/commissions*`, `/admin/withdrawals`, `/admin/payouts/batches`

---

## 1. Billing Separation & Financial Controls

- **SaaS Billing vs. School Fee Collection Firewall:**
  - Verified `assertSeparateSaasAndSchoolFinances` (`packages/analytics/src/policies/index.ts`) rejects any `PLATFORM_SAAS` query referencing school fee tables (`fee_payments`, `fee_invoices`, `financial_journals`, `payroll`).
  - `getPlatformSaasAnalyticsOverview()` (`dashboards.service.ts`) and `getPlatformBillingAnalytics()` (`platform-billing.service.ts`) read strictly from `school_subscriptions`, `billing_invoices`, `billing_payments`, `billing_refunds`, `plan_versions`, and `subscription_plans`.
- **Billing Engine & Gateway Unit Tests (`packages/billing`):**
  - **52 passed** across `7` test files (`packages/billing` + `packages/permissions`), covering:
    - Fixed, per-student, tiered, and hybrid billing plans; proration & invoice draft calculations (`billing-engine.test.ts` — 14 tests).
    - Core minor-unit arithmetic & MRR/ARR calculation (`billing-core.test.ts` — 5 tests).
    - Commission ledger & withdrawal rules (`commission-foundation.test.ts` — 8 tests).
    - Razorpay provider & HMAC signature verification (`provider.test.ts` — 6 tests; `signature.test.ts` — 2 tests).
- **Approval Separation of Duties Verified in Platform UI & APIs:**
  - Manual payment verification (`/admin/billing/payments`, `payment.manual.submittedBy !== actor.userId`).
  - Refund approval (`/admin/billing/refunds`, `refund.requestedBy !== actor.userId`).
  - Partner withdrawal review/approve/start/confirm-payout steps (`/admin/commissions`, `/admin/withdrawals`) and monthly payout batches (`/admin/payouts/batches`, CSV instruction export only after `DRAFT` -> `APPROVED`).
  - Fixed missing SSR page guards (`P26-BUG-03`) on `/admin/commissions`, `/admin/commissions/disputes`, `/admin/withdrawals`, `/admin/payouts/batches` via `authorizeAnyPlatformPagePermission(["platform.billing.manage"])`.

---

## 2. Live Billing Sandbox Note

- All `@arclivo/billing` engine, signature, and commission tests executed cleanly (`PASS`).
- No live Razorpay API charges, payouts, or real database invoices were triggered (`BLOCKED` for live PostgreSQL / gateway E2E; sandbox/unit records only).
