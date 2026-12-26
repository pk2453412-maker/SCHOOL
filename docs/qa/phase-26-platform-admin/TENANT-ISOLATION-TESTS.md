# Phase 26 — Tenant Isolation, Role Separation & Security Tests

**Sources Tested:**
- `packages/permissions/src/engine/policy-evaluator.ts`
- `packages/permissions/src/registry/role-registry.ts`
- `apps/web/src/app/(platform)/layout.tsx`
- `apps/web/src/server/authorization-context.ts`
- `apps/web/src/server/communication/inbox-announcements.service.ts` (`getPlatformCommunicationOverview`)
- `apps/web/src/server/analytics/dashboards.service.ts` (`getPlatformSaasAnalyticsOverview`)
- `apps/web/src/server/platform/school-control-operations.service.ts` (`updateSchoolLifecycle`)
- `apps/web/src/server/platform/school-control.service.ts` (`schoolControl`)

---

## 1. Security & Tenant-Isolation Test Matrix

| Test Case ID | Scenario Verified | Expected Behavior | Status | Source Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **T26-SEC-01** | **School Admin/Owner isolation from Platform Admin routes** | `getVerifiedPlatformActor()` rejects sessions with `schoolId` or `membershipId`; school role templates contain `0` `platform.*` permissions; evaluator denies `PLATFORM` scopes for `SCHOOL` subjects. | **PASS** | `tests/qa/phase26-platform-admin-backend.test.ts`, `authorization-context.ts` |
| **T26-SEC-02** | **Sales Partner boundary from Admin Admin-only pages & permissions** | `(platform)/layout.tsx` redirects `Sales Partner` out of `/admin/*` to `/partner/*`; `SALES_EXECUTIVE` template lacks `schools.*`, `billing.*`, `roles.*`, `analytics.*`, `mobile_apps.publish_release`; navigation filter strips Admin items. | **PASS** | `tests/qa/phase26-platform-admin-backend.test.ts`, `phase26-platform-admin-web.test.tsx`, `platform-layout` |
| **T26-SEC-03** | **2FA freshness window (`15 min`) enforcement** | `authorizePlatformPermissionInTransaction` denies requests when `twoFactorVerifiedAt` is null or `> 15 min` old (`two_factor_required`), and `(platform)/layout.tsx` redirects stale 2FA to `/admin-login`. | **PASS** | `tests/qa/phase26-platform-admin-backend.test.ts`, `platform-authorization.service.ts` |
| **T26-SEC-04** | **Fail-closed Communication Overview (`P26-BUG-01` regression)** | `getPlatformCommunicationOverview` rejects with `403` when `platform.operations.view` is denied or permission verification throws, preventing fail-open bypass. | **PASS** | `tests/qa/phase26-platform-admin-backend.test.ts` |
| **T26-SEC-05** | **Pre-auth SaaS Analytics Query & 403 Error Handling (`P26-BUG-02` regression)** | Unauthenticated returns `401`; unauthorized platform session returns `403` (not `500`) without executing un-scoped `analyticsUsageRecord.aggregate`. | **PASS** | `tests/qa/phase26-platform-admin-backend.test.ts`, `route.ts` |
| **T26-SEC-06** | **School control per-tenant DB session pinning & non-destructive lifecycle** | `schoolControl()` validates UUID, checks platform permission first, sets `app.current_platform_school_id` & `app.current_school_id` in `withPlatformTransaction`; `updateSchoolLifecycle` preserves data (`ARCHIVED`/`SUSPENDED`) and blocks suspension during active transport trips/handovers. | **PASS** (Static + Mock; live SQL **BLOCKED**) | `school-control.service.ts`, `school-control-operations.service.ts` |
| **T26-SEC-07** | **Platform Security Release Gates & Portal V2 Isolation** | Existing security test suite covering permissions, auth validation, password hashing, storage path safety, and release gates. | **PASS** | `pnpm test:security` (`7` files, `40` tests) |
