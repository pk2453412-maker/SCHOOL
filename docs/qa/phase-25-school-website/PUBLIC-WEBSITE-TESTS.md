# Phase 25 — Public School Website, SEO & Unavailability Tests

**Scope:** `apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx`, `apps/web/src/app/preview/website/[token]/page.tsx`, `@arclivo/website-builder` (`WebsiteRenderer`, SEO metadata, JSON-LD), and `tests/security/website-portal-v2.test.ts`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Verified Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PW-PUB-01** | Draft Preview Page (`WebsitePreviewPage`) token validation & non-indexed preview | Valid token renders `"Preview Mode"` + real `WebsiteRenderer` with `noindex/nofollow/noarchive`; invalid token throws Next.js `404` fallback (`NEXT_HTTP_ERROR_FALLBACK;404`) | `tests/qa/phase25-public-website-web.test.tsx` (`2/2 PASS`) | **PASS** |
| **PW-PUB-02** | Public Website Renderer accessibility, responsive sections, and multi-school design templates | Renders distinct school designs (`demoSchoolConfigs`), validates contrast/a11y rules, SEO metadata, structured data JSON-LD & canonical URL builders | `@arclivo/website-builder` (`64/64 PASS` across 13 suites incl. `renderer-and-a11y`, `phase15-publishing-and-seo`, `responsive-and-quality`) | **PASS** |
| **PW-PUB-03** | Public site domain state guards (`SUSPENDED`, `UNPUBLISHED`) & domain verification states | Page component enforces `SUSPENDED` & `websitePublished === false` unavailability cards (`page.tsx:157-244`, static audit); `deriveDomainConnectionState` verifies `NOT_CONFIGURED`..`CONNECTED` states | Code audit of `sites/[schoolSlug]/[[...path]]/page.tsx` + `tests/security/website-portal-v2.test.ts` (`2/2 PASS`) | **PASS** (Logic verified; live Next headers E2E `BLOCKED` by DB) |
| **PW-PUB-04** | Live custom domain HTTPS routing, public site SSR & PWA installability in browser | Live server + PostgreSQL domain table lookup | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
