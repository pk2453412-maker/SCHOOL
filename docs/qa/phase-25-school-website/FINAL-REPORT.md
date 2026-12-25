# Phase 25 — Final QA Report (School Website Management / Website Builder)

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 25 — Target: School Website Management / Website Builder (Builder Website + Public School Website + PWA + Android)  
**Overall Phase 25 Outcome:** **Completed within host constraints (`PARTIALLY VERIFIED` overall: all Website Builder, Public/Preview, Mobile & Security Vitest suites `PASS`; live PostgreSQL DB & emulator/browser runtime `BLOCKED`)** — Inspected full Website Builder (`@arclivo/website-builder` + `/portal/website/*`), Public Website (`/(sites)/sites/[schoolSlug]/*`), Draft Preview (`/preview/website/[token]`), CMS, Media, and Android Website/CMS views; verified `WEBSITE_MANAGER` separation of duties; fixed 2 confirmed Android bugs (`P25-BUG-01`..`02`).

---

## 1. Discovered Roles, Builder & Public Site Architecture

- **Authorized Roles (`role-registry.ts`):**
  - `WEBSITE_MANAGER`: Full website editing, pages, templates, theme, media, SEO, redirects, verification, analytics, CMS content management, and `request_publication` — without final `publish`, `approve_publication`, `rollback`, `unpublish`, student PII, or platform permissions.
  - `SCHOOL_OWNER` / `SCHOOL_ADMIN` (and `PRINCIPAL` for CMS approvals / oversight): Publication approval, publishing, rollback, unpublish, and domain configuration.
- **Platforms:**
  - **Builder Website & CMS (`apps/web`):** 16 `/portal/website/*` App Router views + Visual Builder (`BuilderRouteView.tsx`), CMS (`SchoolCmsPortalClient.tsx`), Publishing/Domains/Analytics, backed by `@arclivo/website-builder`.
  - **Public School Website (`apps/web`):** Tenant slug/hostname resolver (`/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx`) with `SUSPENDED` & `UNPUBLISHED` guards, SEO metadata, JSON-LD graph, dynamic CMS routes, unindexed `/preview/website/[token]`, consent-checked public media serving (`/api/public/website-media/[schoolId]/[assetId]`), and host-isolated enquiry forms (`/api/v1/public/forms/[formKey]/submit`).
  - **Android App (`apps/mobile`):** `/(leadership)/website.tsx` (Overview, Pages, Media, mobile review sign-off, Web Studio handoff) and `/(leadership)/principal/website-cms.tsx` (CMS notices/events, 30-day traffic analytics, release lifecycle).

---

## 2. Production Fixes Implemented & Retested

1. **`P25-BUG-01` — Destructive `Rollback` Rendered on Never-Published Draft Releases ([website-cms.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(leadership)/principal/website-cms.tsx)):**
   - Replaced the binary `APPROVED ? Publish : Rollback` check with strict lifecycle mapping: `LIVE` badge for active release, `Publish` (`PUBLISH`) for `APPROVED`, `Approve` (`APPROVE`) for pending review (`SUBMITTED`, `IN_REVIEW`, `PENDING_APPROVAL`, `PENDING`), `Rollback` (`ROLLBACK`) **only** for historical previously published releases (`PUBLISHED`, `ROLLED_BACK`, `ARCHIVED`, `SUPERSEDED`), and read-only status pill for `DRAFT` / other states.
   - Verified in [phase25-website-mobile.test.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/tests/phase25-website-mobile.test.tsx) (`2/2 PASS`).
2. **`P25-BUG-02` — School-Timezone Default Event Date ([website-cms.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(leadership)/principal/website-cms.tsx)):**
   - Updated initial public event date from UTC `new Date().toISOString().slice(0, 10)` to `getSchoolDateIso(new Date(), schoolTimezone?.trim() || "Asia/Kolkata")`.

---

## 3. Verification Counts & Remaining Blockers

- **Website Builder TypeScript & Suite (`@arclivo/website-builder`):** TypeScript Exit `0`; `13/13` test files passed (`64/64` tests).
- **Phase 25 Web Preview, Backend & Entitlements Suite:** `4/4` test files passed (`9/9` tests: [phase25-website-backend.test.ts](file:///C:/Users/i-Windows/Documents/BOT/tests/qa/phase25-website-backend.test.ts), [phase25-public-website-web.test.tsx](file:///C:/Users/i-Windows/Documents/BOT/tests/qa/phase25-public-website-web.test.tsx), `website-entitlements.test.ts`, `website-audit.service.test.ts`).
- **Mobile TypeScript & Full Suite (`@arclivo/mobile`):** TypeScript Exit `0`; `63/63` test files passed (`528/528` tests).
- **Security Release Gates (`vitest.security.config.ts`):** `7/7` test files passed (`40/40` tests, including [website-portal-v2.test.ts](file:///C:/Users/i-Windows/Documents/BOT/tests/security/website-portal-v2.test.ts)).
- **Remaining Blockers (`BLOCKED`):** Live PostgreSQL execution (`publication.service.ts` SQL transactions, public custom-domain SSR lookup, real media disk uploads) and browser/PWA/Android emulator runtime tests remain blocked on this host because Docker PostgreSQL and `adb`/emulator are unavailable.

---

## 4. Phase 25 Documentation Index

1. [FEATURE-INVENTORY.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/FEATURE-INVENTORY.md)
2. [ROLE-AND-PERMISSIONS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/ROLE-AND-PERMISSIONS.md)
3. [PLATFORM-COMPARISON.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/PLATFORM-COMPARISON.md)
4. [BUG-TRACKER.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/BUG-TRACKER.md)
5. [BUILDER-UI-AUDIT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/BUILDER-UI-AUDIT.md)
6. [PUBLIC-WEBSITE-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/PUBLIC-WEBSITE-TESTS.md)
7. [CONTENT-AND-MEDIA-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/CONTENT-AND-MEDIA-TESTS.md)
8. [PUBLISHING-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/PUBLISHING-TESTS.md)
9. [TENANT-ISOLATION-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/TENANT-ISOLATION-TESTS.md)
10. [ENQUIRY-INTEGRATION-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/ENQUIRY-INTEGRATION-TESTS.md)
11. [TEST-RESULTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/TEST-RESULTS.md)
12. [FINAL-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-25-school-website/FINAL-REPORT.md)
