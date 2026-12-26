# Phase 26 — Platform Admin Website Final QA Report

**Project:** Arclivo School Cloud (`c:\Users\pk245\OneDrive\Desktop\f-school\SCHOOL`)  
**Phase:** 26 — Platform Admin Website  
**Expected Platform:** Website (`/admin/*`, `/platform/*`, `/admin-login`)  
**Non-Applicable Surfaces:** **NOT APPLICABLE** — Platform Admin does **not** ship a mobile PWA or native Android app (`PlatformAppShell` sets `partner={false}`, omitting `PartnerInstall` and mobile bottom tabs; Sales Partner separately uses `/partner/*`).  
**Phase 26 Verdict:** **PARTIALLY VERIFIED** (All discovered Admin security, RBAC, billing, release console, partner oversight, and UI unit/component suites **PASS** after fixes; live PostgreSQL execution, full production `next build`, and live browser sessions remain **BLOCKED**).

---

## 1. Actual Admin Routes & Feature Inventory Summary

- **Web Pages (`apps/web/src/app/(platform)/`):** `178` files discovered (`167` under `/admin/*`, `2` under `/platform/*` (`/platform/roles`, `/platform/support-access`), plus layout/error/loading helpers). Every static and dynamic route referenced by `platformNavigation` (`8` section definitions, `12` `quickCreate` entries) resolves cleanly on disk.
- **API Handlers (`apps/web/src/app/api/platform/` & `apps/web/src/app/api/v1/platform/`):** `226` route handlers discovered covering authentication/MFA/roles, company dashboard/search/notifications/activity, school directory/onboarding/lifecycle (`SUSPENDED`/`ARCHIVED` non-destructive guards), SaaS subscriptions/plans/invoices/payments/refunds, partner commissions/withdrawals/payout batches/disputes, CRM & Sales Partner oversight, white-label mobile app release console & QR/A4 posters, websites/domains/marketing CMS, and support/incidents/automation/QA control.

---

## 2. Feature & Test Verification Tally (Evidence-Based)

| Category | Audited Areas | PASS (Unit/Component/Static) | FAIL | BLOCKED (Live DB / Browser / Build) | NOT TESTED (Unrun Live Runtime) | NOT APPLICABLE |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Security, 2FA, Tenant Isolation & Page Guards** | 7 controls (`T26-SEC-01`..`07`) | 7 | 0 | 1 (`SQL RLS` on live DB) | 0 | 0 |
| **Dashboard, Navigation & Responsive Shell (`360px` / `1440px`)** | 6 surfaces | 6 (DOM/CSS + unit) | 0 | 1 (Live browser capture) | 0 | 2 (PWA / Android App) |
| **Billing, Subscriptions & Partner Payouts** | 5 workflows (`packages/billing`, finance & commissions) | 5 | 0 | 1 (Live Razorpay sandbox / DB E2E) | 0 | 0 |
| **Release Console, QR Posters & App Config** | 4 workflows (`packages/app-generator`, `mobile-apps`) | 4 | 0 | 1 (Live Gradle signing / distribution) | 0 | 0 |
| **Sales Partner Integration & Oversight** | 4 workflows (`/admin/sales/**`, partner apps/targets) | 4 | 0 | 1 (Live multi-partner DB attribution) | 0 | 0 |
| **School Directory, Lifecycle, Support & System (`[section]`)** | 3 core workflows | 3 | 0 | 1 (Live PostgreSQL / `next build`) | 1 (Manual 21-section `[section]` smoke) | 0 |

*(Note: Individual unit/component test suites passed across **48 test files / 261 test cases**: `9/9` (`62/62`), `1/1` (`10/10`), `7/7` (`40/40`), `23/23` (`124/124`), `8/8` (`25/25`) with `0` failures and `0` Phase 26 TypeScript errors.)*

---

## 3. Defects Fixed & Retest Results

1. **`P26-BUG-01` (Critical — Fail-Open Auth Bypass):** `apps/web/src/server/communication/inbox-announcements.service.ts` (`getPlatformCommunicationOverview`) caught permission-check failures via `.catch(() => ({ allowed: true }))` and lacked an explicit `auth.scope === "PLATFORM"` check. **Fixed & Retested:** **PASS** (`tests/qa/phase26-platform-admin-backend.test.ts`).
2. **`P26-BUG-02` (High — Pre-Auth SaaS Analytics Query & `500` Leak):** `apps/web/src/server/analytics/dashboards.service.ts` (`getPlatformSaasAnalyticsOverview`) queried Prisma directly outside `withPlatformTransaction` before verifying `platform.analytics.view`, and `/api/v1/platform/analytics` mapped `PlatformBillingError` to HTTP `500`. **Fixed & Retested:** **PASS** (`phase26-platform-admin-backend.test.ts`).
3. **`P26-BUG-03` (High — Missing SSR Permission Gates & `/api/v1/platform/automation` `500` Leak):** Added `authorizeAnyPlatformPagePermission` in `apps/web/src/server/platform/platform-page-guard.ts` across commission/payout/dispute, analytics, marketing CMS, and mobile-app admin pages; caught `403`/`404` on QR poster pages; mapped `PlatformReportingError` in `/api/v1/platform/automation`. **Fixed & Retested:** **PASS** (`phase26-platform-admin-backend.test.ts` + `apps/web/src/features/platform/phase26-platform-admin-web.test.tsx`).
4. **`P26-BUG-04` (Medium — UX Copy & Broken Partner Metric Destination):** Replaced internal copy `"QR decoding validation is reserved for Phase 10."` in `SchoolAppPrintMaterialsPanel.tsx` and corrected `"Active sales partners"` metric card `href` in `apps/web/src/app/(platform)/admin/page.tsx` from `/platform/roles` to `/admin/sales/partners`. **Fixed & Retested:** **PASS** (`phase26-platform-admin-web.test.tsx`).

---

## 4. Permission & Tenant-Isolation Verification Summary

- **`SUPER_ADMIN` vs `SCHOOL_*`:** `getVerifiedPlatformActor()` rejects any session carrying `schoolId` or `membershipId`; zero `SCHOOL` role templates contain `platform.*` grants; the policy evaluator blocks `PLATFORM`-scoped checks for non-platform actors.
- **`SUPER_ADMIN` vs `SALES_EXECUTIVE`:** `(platform)/layout.tsx` redirects `Sales Partner` actors to `/partner/*`; `SALES_EXECUTIVE` lacks billing, school lifecycle, role management, analytics, operations, and release publish permissions.
- **2FA Window:** `15`-minute `twoFactorVerifiedAt` requirement enforced in both `(platform)/layout.tsx` and `authorizePlatformPermissionInTransaction()`.
- **No Unresolved Critical Isolation / Privilege Escalation Bugs:** All confirmed security issues in Platform Admin (`P26-BUG-01`..`03`) were fixed and regression-tested.

---

## 5. Checks Actually Run & Remaining Blockers

- **Executed & Passing:** `phase26-platform-admin-backend.test.ts` + `phase26-platform-admin-web.test.tsx` + `packages/billing` + `packages/permissions` (`9/9` files, `62/62` tests), `pnpm qa:responsive:check` (`1/1`, `10/10`), `pnpm test:security` (`7/7`, `40/40`), white-label/marketing/platform Vitest run (`23/23`, `124/124`), `vitest.qa-control.config.ts` (`8/8`, `25/25`), and `@arclivo/web` TypeScript filter (`0` Phase 26 errors).
- **Remaining Blockers (`BLOCKED`):**
  1. **Local PostgreSQL Offline (`127.0.0.1:55432` & `5432`):** Prevents executing real SQL migrations/RLS, live Admin-to-School propagation E2E, and live Playwright browser sessions. *Next Action:* Start Docker/PostgreSQL test stack, run `pnpm qa:setup && pnpm qa:seed`, and run live Admin E2E.
  2. **Production Web Build (`pnpm --filter @arclivo/web build`) Cancelled After >24 min Hang:** `next build --webpack` stalled at `Creating an optimized production build ...` on this Windows/OneDrive workspace without emitting `.next`. *Next Action:* Run `pnpm --filter @arclivo/web build` in CI or local non-OneDrive SSD checkout.
  3. **Android Release Signing & Apple Distribution:** Live keystore APK signing and iOS App Store / TestFlight distribution cannot execute without Android SDK/keystore credentials and Apple developer provisioning.

---

## 6. Phase 26 QA Evidence Files (`docs/qa/phase-26-platform-admin/`)

- [FEATURE-INVENTORY.md](./FEATURE-INVENTORY.md)
- [ROLE-AND-PERMISSIONS.md](./ROLE-AND-PERMISSIONS.md)
- [BUG-TRACKER.md](./BUG-TRACKER.md)
- [UI-AUDIT.md](./UI-AUDIT.md)
- [TENANT-ISOLATION-TESTS.md](./TENANT-ISOLATION-TESTS.md)
- [BILLING-TESTS.md](./BILLING-TESTS.md)
- [RELEASE-CONSOLE-TESTS.md](./RELEASE-CONSOLE-TESTS.md)
- [SALES-PARTNER-INTEGRATION-TESTS.md](./SALES-PARTNER-INTEGRATION-TESTS.md)
- [TEST-RESULTS.md](./TEST-RESULTS.md)
- [FINAL-REPORT.md](./FINAL-REPORT.md)
