# Phase 25 — Content, Media & CMS Integration Tests

**Scope:** Visual Builder schema safety & rich text sanitization, Website Media library security (`website-media.service.ts`), CMS collection binding (`phase14-cms-integration`), and Android Overview/Pages/Media views (`(leadership)/website.tsx`).

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Verified Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PW-CNT-01** | Rich text XSS, `javascript:` URL blocking & schema validation in editor & NavigationEditor | Rejects `javascript:` hrefs & unsafe payloads in `schemas-and-security.test.ts` and `editor-ui-inspector-and-security.test.tsx` | `@arclivo/website-builder` (`13/13` suites PASS) | **PASS** |
| **PW-CNT-02** | Drag-and-drop insertion, reordering, undo/redo history & CMS collection binding | Editor store history (`4/4`), drag-and-drop/limits (`3/3`), CMS collection binding (`phase14-cms-integration.test.tsx`) pass cleanly | `@arclivo/website-builder` (`64/64` tests PASS) | **PASS** |
| **PW-CNT-03** | Website media public serving consent & UUID/path validation (`loadPublicWebsiteMediaBytes`) | Rejects invalid UUIDs (`null`), queries `visibility: "PUBLIC"`, `approvedForPublic: true`, `consentStatus IN ("NOT_REQUIRED", "VERIFIED")` or active brand logo/favicon, and validates `storageKey` prefix | `tests/qa/phase25-website-backend.test.ts`, `website-media.service.ts:539-617` | **PASS** |
| **PW-CNT-04** | Website storage quota & plan entitlements (`website-entitlements.test.ts`) & Website audit tool | Plan storage & feature gates pass (`1/1`); website audit service passes (`3/3`) | `apps/web/src/server/school/website-entitlements.test.ts`, `website-audit.service.test.ts` | **PASS** |
| **PW-CNT-05** | Android `SchoolWebsiteScreen` Overview metrics & `mark-mobile-reviewed` mutation | Displays website metrics (`85%` setup progress) and posts `mark-mobile-reviewed` action cleanly | `apps/mobile/tests/phase25-website-mobile.test.tsx` (`2/2 PASS`) | **PASS** |
| **PW-CNT-06** | Live multipart file upload & MIME signature storage on local disk with PostgreSQL rows | Real DB transaction + file write | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
