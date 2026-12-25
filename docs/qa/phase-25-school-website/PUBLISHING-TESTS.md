# Phase 25 — Preview, Approval, Publishing & Rollback Tests

**Scope:** `publication.service.ts` (`submitReleaseForPublicationApproval`, `decideReleaseApproval`, `publishApprovedWebsiteRelease`, `scheduleWebsiteReleasePublication`, `rollbackWebsiteToHistoricalRelease`, `unpublishSchoolWebsite`), `/api/v1/school/website/releases`, and Android `PrincipalWebsiteCmsScreen`.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Verified Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PW-RLS-01** | Candidate validation, SEO audit, release diff comparison & `phase15-publishing-and-seo` checks | Diff, SEO audit, and publishing policy checks pass across 8 test cases | `packages/website-builder/tests/phase15-publishing-and-seo.test.tsx` (`8/8 PASS`) | **PASS** |
| **PW-RLS-02** | Android Release Lifecycle Action Buttons (`P25-BUG-01`) | Renders `LIVE` badge on active release, `Publish` for `APPROVED`, `Approve` for `IN_REVIEW`, `Rollback` strictly on historical `ARCHIVED`/`PUBLISHED` non-live releases, and `DRAFT` badge (zero Rollback buttons) on `DRAFT` | `apps/mobile/tests/phase25-website-mobile.test.tsx` (`2/2 PASS`) | **PASS** |
| **PW-RLS-03** | Draft preview access & `404` for unauthorized/invalid tokens | Renders draft preview banner + renderer when authorized; triggers `NEXT_HTTP_ERROR_FALLBACK;404` when null | `tests/qa/phase25-public-website-web.test.tsx` (`2/2 PASS`) | **PASS** |
| **PW-RLS-04** | Live PostgreSQL transaction for approval hash verification, publish, unpublish & rollback | Real SQL `website_releases` & `website_publication_approvals` queries | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
