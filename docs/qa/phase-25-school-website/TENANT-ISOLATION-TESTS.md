# Phase 25 — Multi-Tenant School Isolation Tests

**Scope:** `@arclivo/website-builder` multi-tenant renderer/cache tests, `SchoolPortalBuilderView` actor-kind boundary, `loadPublicWebsiteMediaBytes` tenant path check, and `WEBSITE_MANAGER` RBAC separation.

---

## 1. Isolation Verification Matrix

| Case ID | Tenant Boundary Check | Enforced Result | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PW-TEN-01** | Cross-school cache & isolated rendering (`multi-tenant-and-cache.test.ts` + `editor-drag-drop-and-limits.test.tsx`) | Multi-school snapshots & saved sections remain isolated (`allowPlatformSavedSections: false` for school builder) | `@arclivo/website-builder` (`13/13` suites PASS) | **PASS** |
| **PW-TEN-02** | Builder actor isolation (`SchoolPortalBuilderView`) | Renders builder for `actorKind === "school"` and renders `AccessDeniedState` for non-school (`"platform"`) actor | `tests/qa/phase25-public-website-web.test.tsx` (`2/2 PASS`) | **PASS** |
| **PW-TEN-03** | Cross-tenant media isolation (`loadPublicWebsiteMediaBytes`) | Rejects unapproved/wrong-school IDs and verifies `storageKey` prefix `public/schools/${schoolId}/...` | `tests/qa/phase25-website-backend.test.ts`, `website-media.service.ts:603` | **PASS** |
| **PW-TEN-04** | Live PostgreSQL RLS (`app.current_school_id` & `app.public_website_resolution`) execution | Live DB RLS verification | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
