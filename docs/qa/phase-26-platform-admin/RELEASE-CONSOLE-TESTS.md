# Phase 26 — Release Console & Distribution Management Tests

**Status:** **SUPPORTED** (`apps/web/src/app/(platform)/admin/mobile-apps/*`, `packages/app-generator/**`, `apps/web/src/server/white-label/mobile-apps.service.ts`)

---

## 1. Audited Release Console Workflows

1. **Application Identity & Configuration:** `/admin/mobile-apps`, `/admin/mobile-apps/new`, `/admin/mobile-apps/[schoolAppId]` (`createSchoolMobileApp`, `updateSchoolMobileApp`, duplicate package guard, subscription feature entitlement check).
2. **Android Build Queue & Signing Governance:** `/admin/mobile-apps/build-queue`, `/admin/mobile-apps/build-logs`, `/admin/mobile-apps/[schoolAppId]/builds` (`triggerAndroidAppBuild`, `cancelAndroidBuild`, `retryAndroidBuild`, redacted build logs without signing secrets, `manage_signing` permission boundary).
3. **Immutable Release Pipeline:** `/admin/mobile-apps/releases`, `/admin/mobile-apps/releases/new`, `/admin/mobile-apps/releases/[releaseId]`, `/admin/mobile-apps/[schoolAppId]/release-history`, plus `/api/v1/platform/mobile-apps/releases/[releaseId]/{validate,approve,schedule,publish,withdraw,restore}` and `/api/v1/platform/mobile-apps/[schoolAppId]/publish-platforms` for atomic Android + iPhone PWA pairing.
4. **QR Codes, Download Links & Installation Posters:** `/admin/mobile-apps/posters`, `/admin/mobile-apps/[schoolAppId]/posters`, `/admin/mobile-apps/[schoolAppId]/download-links`, `/api/v1/platform/mobile-apps/[schoolAppId]/print` — requires an active, ownership-verified, TLS-ready custom school domain before generating PNG/SVG QR codes or A4 bilingual/themed installation PDF posters.

---

## 2. Automated Tests & Defects Resolved

- **Automated Verification (`task-2321`):**
  - `apps/web/src/server/white-label/mobile-apps.service.test.ts` (**4/4 PASS**): 3-school white-label isolation, duplicate Android package & feature rejection, granular RBAC including `manage_signing` secret protection, build queue/cancel/retry lifecycle.
  - `packages/app-generator/src/white-label-phase1.test.ts` (**5/5 PASS**) & `white-label-phase2.test.ts` (**5/5 PASS**): Real PNG synthesis, SVG/XSS upload rejection, build state transitions, secret log redaction.
  - `packages/app-generator/src/releases/release-policy.test.ts` (**6/6 PASS**): Release validation, approval/publish/withdraw invariants.
  - `apps/web/src/features/mobile-app-management/installation-poster.test.ts` (**1/1 PASS**): Valid A4 PDF poster generation with embedded QR image.
  - `apps/web/src/features/platform/phase26-platform-admin-web.test.tsx`: Verified SSR permission gates on `/admin/mobile-apps/releases`, `/posters`, `[schoolAppId]/posters` (`403` -> `<AccessDeniedState />`, `404` -> `notFound()`), and removal of `"QR decoding validation is reserved for Phase 10."` placeholder copy (`P26-BUG-04`).
- **Environment Blockers (`BLOCKED`):**
  - Executing live Gradle APK signing builds and distributing real APK / iOS IPA packages requires Android SDK / keystore provisioning and Apple/device test hosts unavailable in this local environment.
