# Phase 26 — Platform Admin Roles & Permissions Matrix

**Sources:** `packages/permissions/src/registry/role-registry.ts`, `packages/permissions/src/registry/permission-registry.ts`, `packages/permissions/src/server/platform-authorization.service.ts`, `apps/web/src/server/authorization-context.ts`, `apps/web/src/app/(platform)/layout.tsx`.

---

## 1. Platform vs. School Context Separation

| Role / Actor Type | Context | `schoolId` / `platformMembershipId` Rule | Platform Admin Access (`(platform)/admin/*`) |
| :--- | :--- | :--- | :--- |
| **`SUPER_ADMIN` ("Admin")** | `PLATFORM` | `schoolId === null`, active `platformMembershipId` | **ALLOWED** — requires `requiresTwoFactor: true`, `delegationRestricted: true`, and `twoFactorVerifiedAt` within 15 minutes (`recentTwoFactorWindowMs = 15 * 60 * 1000`) |
| **`SALES_EXECUTIVE` ("Sales Partner")** | `PLATFORM` | `schoolId === null`, active `platformMembershipId` | **DENIED / REDIRECTED** — `(platform)/layout.tsx` redirects to `/partner` (or `/partner/*` for `/admin/sales/*`); backend denies non-sales `platform.*` permissions |
| **`SCHOOL_OWNER` / `SCHOOL_ADMIN` / School Staff** | `SCHOOL` | Requires `schoolId !== null` & `membershipId !== null` | **DENIED** — `getVerifiedPlatformActor()` rejects any session carrying `schoolId` or `membershipId`; zero `platform.*` grants exist on school templates |
| **Expired 2FA / Unauthenticated Web Session** | Any | Missing session or `twoFactorVerifiedAt >= 15 min` | **DENIED / REDIRECTED** — `(platform)/layout.tsx` redirects to `/admin-login`; `authorizePlatformPermissionInTransaction()` rejects expired 2FA (`two_factor_required`) |

---

## 2. Permission Boundary Highlights (`role-registry.ts` & Policy Evaluator)

- **`SUPER_ADMIN` Capabilities:** Platform dashboard/search/notifications/activity (`platform.dashboard.view`, `platform.activity.view/export`), tenant lifecycle (`platform.schools.*`, `platform.branches.*`), billing & commission oversight (`platform.billing.*`, `platform.subscriptions.*`), domains/websites (`platform.domains.*`, `platform.websites.*`), mobile app releases & distribution (`platform.mobile.*`, `platform.mobile_apps.*`), support & scoped support access (`platform.support.*`, `platform.incidents.*`), backups/system/QA (`platform.operations.*`, `platform.system.health`, `platform.qa.*`), role management (`platform.roles.*` with fresh 2FA), and partner oversight (`platform.sales.*`).
- **`SALES_EXECUTIVE` Capabilities (Least Privilege):** Granted ONLY `platform.sales.view_leads`, `manage_leads`, `leads.view`, `leads.manage`, `analytics.view`, `view_prospects`, `manage_prospects`, `book_demos`, `manage_onboarding`. Explicitly withheld: `platform.schools.create`, `platform.schools.suspend`, `platform.billing.manage`, `platform.billing.invoices.view`, `platform.roles.assign`, `platform.analytics.view`, `platform.operations.view`, `platform.mobile_apps.publish_release`.
- **Evaluator Enforcement:** `packages/permissions/src/engine/policy-evaluator.ts` rejects any `PLATFORM`-scoped permission if `subject.context !== "PLATFORM"` or `subject.schoolId !== null`, even if a grant array contains that permission key.

---

## 3. Audit Repairs Made for Role & Page Permission Enforcement (Phase 26)

1. **`P26-BUG-01` (`inbox-announcements.service.ts`):** Removed fail-open `.catch(() => ({ allowed: true }))` on `platform.operations.view` check and required strict `auth.allowed && auth.scope === "PLATFORM"`.
2. **`P26-BUG-02` (`dashboards.service.ts` & `/api/v1/platform/analytics`):** Enforced `platform.analytics.view` / `platform.billing.invoices.view` inside `withPlatformTransaction` before executing Prisma aggregate queries, and mapped `PlatformBillingError` to 403 instead of 500.
3. **`P26-BUG-03` (`platform-page-guard.ts` + Admin SSR pages):** Added explicit server-side permission gates returning `<AccessDeniedState />` cleanly across `/admin/commissions*`, `/admin/withdrawals`, `/admin/payouts/batches`, `/admin/analytics/*`, `/admin/marketing/content`, and `/admin/mobile-apps/*` (including 403/404 handling on QR/poster pages) plus proper 403 error mapping on `/api/v1/platform/automation`.
