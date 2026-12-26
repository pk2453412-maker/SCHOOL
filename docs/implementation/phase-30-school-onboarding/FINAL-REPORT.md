# Phase 30 — New School Tenant Onboarding & Go-Live Verification Report

**Project:** Arclivo School Cloud ERP (`c:\Users\pk245\OneDrive\Desktop\f-school\SCHOOL`)  
**Prior Audit References Reviewed:** Phase 27 System Integration QA ([docs/qa/phase-27-system-integration/FINAL-REPORT.md](../../qa/phase-27-system-integration/FINAL-REPORT.md)), Phase 28 Production Launch Readiness ([docs/release/phase-28-production-launch/LAUNCH-READINESS-REPORT.md](../../release/phase-28-production-launch/LAUNCH-READINESS-REPORT.md)). *(Note: No `phase-29` / stabilization directory exists in `docs/`.)*  
**Final Onboarding Status:** **`NOT READY`** (Code-level onboarding flows, resumable drafts, schema alignment, role/tenant isolation, TypeScript builds, and unit/UI suites **PASS** after Phase 30 fixes; live PostgreSQL provisioning/persistence, live Next.js build/browser sessions, external email invite delivery, and signed Android APK distribution remain **BLOCKED** on host.)

---

## 1. Audited Onboarding Steps & Supported Platforms

Detailed stage-by-stage breakdown in [GO-LIVE-CHECKLIST.md](./GO-LIVE-CHECKLIST.md).

1. **Platform Provisioning & Ownership Handoff (Website `/admin/schools/new`, `/admin/schools/[id]/onboarding`, `/accept-school-invitation`):**
   - 10-stage Platform Admin wizard (`SchoolProvisioningWizard`) with duplicate review, school-code suggestion, server draft save (`/api/platform/schools/draft`), local browser refresh recovery, idempotent creation (`/api/platform/schools`), subscription/module plan attachment, and 72-hour hash-token owner/admin invitation acceptance (`SchoolInvitationForm` / `SchoolInvitationAcceptance`).
2. **School Foundation Setup Progress (Website `/portal/setup` & Android `/(leadership)/principal/setup`):**
   - Live tenant-isolated readiness checklist (`/api/v1/school/setup` -> `getSchoolSetupChecklistData`) tracking required milestones (`school_profile`, `branding`, `primary_branch`, `academic_session`, `owner_role`, `account_security`, `subscription`) and go-live operational milestones (`website_setup`, `custom_domain`, `classes`, `subjects`, `timetable`, `school_calendar`, `team_invitations`, `student_onboarding`, `mobile_pwa_access`) plus real module counts (`attendance_daily`, `fee_structure`, `homework`, `examinations`).
3. **Profile, Branding, Academics, Users, Data Imports & Client Access:**
   - Profile/logo branding (`SchoolProfileAndBrandingForm` restricted to public `BRANDING` assets), branches, academic sessions, calendar events, classes/subjects/timetables, branch-scoped staff invitations (`InviteSchoolUserForm` / `POST /api/v1/school/settings/users`), student/guardian invites (`/api/v1/school/students/[id]/invite`), validated CSV/Excel imports (`BulkImportWizard` + HR/academics/attendance imports with formula stripping and capacity checks), and Website/PWA/Android settings (`/portal/settings/mobile`, `/portal/settings/mobile-app`, `/download-app`).
   - Supported platforms: **Website** (full Platform Admin provisioning + School Admin setup), **School / iPhone PWA** (`/manifest.webmanifest` -> `/portal/` & `/app/[slug]/manifest.webmanifest`, Safari `Add to Home Screen`), **Android** (`/(admin)/more`, `/(owner)/more`, `/(leadership)/principal/setup` synced with `/api/v1/school/setup`; master APK `com.arclivolabs.schoolcloud` or isolated white-label APK).

---

## 2. Confirmed Defects Found & Fixes Implemented (`P30-BUG-01`..`04`)

| Bug ID | Severity | Component / File | Root Cause | Fix & Regression Verification |
| :--- | :--- | :--- | :--- | :--- |
| **`P30-BUG-01`** | **HIGH** | `apps/mobile/app/(leadership)/principal/setup.tsx`, `(admin)/more.tsx`, `(owner)/more.tsx`, `packages/api-client/src/index.ts` | Mobile setup screen expected `completionPercentage` / `completedCount` / `totalCount` / `futureModules` instead of the actual `/api/v1/school/setup` payload (`completionPercent`, `requiredDone`, `requiredTotal`, `futureSteps`), hardcoded path instead of `MOBILE_ENDPOINTS.schoolSetup`, lacked route mappings for calendar/imports/mobile/billing, and was hidden from Admin & Owner `More` menus. | Registered `MOBILE_ENDPOINTS.schoolSetup`, aligned field mapping with legacy fallbacks, added native route mappings, and added permission-gated `Setup Readiness` entries to `(admin)/more.tsx` & `(owner)/more.tsx`. Verified via `phase30-onboarding-setup.test.tsx` (`2/2 PASS`), `phase27-system-integration.test.ts` (`4/4 PASS`), and `@arclivo/mobile lint` (`Exit 0`). |
| **`P30-BUG-02`** | **HIGH** | `apps/web/src/server/school/school-erp.service.ts`, `SchoolSetupView.tsx`, `/portal/setup/page.tsx`, `dashboard.service.ts` | Checklist showed stale `"Available Phase 01–16 steps"` and `"Phase 20–23 future"` prerequisites and omitted calendar events, staff invitations, student bulk import, and PWA/mobile setup status. | Added real DB checks (`school_memberships > 1`, `school_calendar_events`, `students`, `school_applications`, attendance/fees/exams counts), added explicit remaining required steps counter, and replaced stale phase labels. Verified in `phase30-school-onboarding.test.tsx` & `@arclivo/web typecheck` (`Exit 0`). |
| **`P30-BUG-03`** | **MEDIUM** | `apps/web/src/features/platform/school-provisioning-wizard.tsx` | Advancing with `Next` skipped validating required stage fields until Step 10 (`Review`), and relied solely on manual `"Save draft"` clicks without local refresh recovery. | Added current-stage required validation (`noValidate` + explicit missing field labels), non-blocking server draft auto-save on stage advance, and browser `localStorage` draft restore (cleared on creation; zero secrets stored). Verified in `phase30-school-onboarding.test.tsx` (`4/4 PASS`). |
| **`P30-BUG-04`** | **LOW/MED** | `apps/web/src/features/school-dashboard/SchoolSettingsClients.tsx`, `apps/web/src/features/students/components/BulkImportWizard.tsx` | `InviteSchoolUserForm` and `BulkImportWizard` lacked `catch` error handling around `fetch` (unhandled rejections on transient network loss) and `InviteSchoolUserForm` did not validate missing branch selection when branches exist. | Added explicit network-error alerts preserving retry state and branch-selection validation in `InviteSchoolUserForm`. Verified in `phase30-school-onboarding.test.tsx`. |

---

## 3. Checks Executed & Observed Outcomes

- `pnpm --filter @arclivo/api-client typecheck` & `pnpm --filter @arclivo/api-client test`: **Exit `0`** (`1/1` file, `5/5` tests passed).
- `pnpm vitest run apps/web/src/features/platform/phase30-school-onboarding.test.tsx apps/web/src/features/platform/phase26-platform-admin-web.test.tsx tests/qa/phase27-system-integration.test.ts`: **Exit `0`** (`3/3` files, `14/14` tests passed).
- `pnpm test:security` (`vitest.security.config.ts`): **Exit `0`** (`7/7` files, `40/40` tests passed).
- `pnpm --filter @arclivo/mobile lint` (`tsc --noEmit`): **Exit `0`** (`0` errors after `setup.tsx` fix).
- `pnpm --filter @arclivo/mobile exec vitest run tests/phase30-onboarding-setup.test.tsx`: **Exit `0`** (`1/1` file, `2/2` tests passed).
- `pnpm --filter @arclivo/mobile test`: **Re-running post-edit (`task-3014`)** — previous clean pre-TypeScript-fix pass was `65/65` files (`531/531` tests); latest post-edit run results recorded in session verification.
- `pnpm --filter @arclivo/web typecheck`: **Exit `0`** (`0` errors across all of `apps/web`).

---

## 4. Remaining Gaps, Manual Steps & Owner Blockers

1. **Isolated PostgreSQL / Redis Stack Offline (`127.0.0.1:55432` & `5432` closed):** Required to run `provisionSchool` SQL transactions, apply all `103` Prisma migrations, execute bulk student import persistence, test real invitation acceptance/password setup, and verify live SQL tenant isolation (`RLS`).
2. **External Email / SMS / Billing Gateway / Custom Domain DNS Adapters Disabled by Default:** Copying and sending 72h invitation links stays manual until `RESEND_API_KEY` / live communication and domain DNS provisioning are configured.
3. **Production Web Build, Live Browser E2E, & Signed Android APK:** Next.js production Docker image (`infrastructure/docker/web.Dockerfile`), live Chrome/iOS Safari PWA install checks, and Android signed `.apk`/`.aab` device install testing remain unexecuted on this Windows host.
