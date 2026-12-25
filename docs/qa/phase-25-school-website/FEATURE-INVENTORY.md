# Phase 25 — School Website Management / Website Builder Feature Inventory

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 25 (Target: School Website Management / Website Builder — Builder Website + Public School Website + PWA + Android Surfaces)  
**Discovery Basis:** Audit of `packages/permissions/src/registry/role-registry.ts`, `packages/website-builder/**`, `apps/web/src/app/(portal)/portal/website/**`, `apps/web/src/app/(sites)/sites/[schoolSlug]/**`, `apps/web/src/app/preview/website/[token]/**`, `apps/web/src/app/api/v1/school/website/**`, `apps/web/src/app/api/v1/school/cms/**`, `apps/web/src/app/api/public/**`, and `apps/mobile/app/(leadership)/{website.tsx,principal/website-cms.tsx}`.

---

## 1. Authorized Website Roles in Codebase

1. **`WEBSITE_MANAGER` (`role-registry.ts`):** Authoring, design, pages, navigation, theme, templates, media, SEO, redirects, verification, analytics, and requesting publication (`school.website.request_publication`) + full `school.cms.*` management, **without** final publish, approve-publication, rollback, unpublish, student PII, or platform permissions.
2. **`SCHOOL_OWNER` & `SCHOOL_ADMIN`:** Hold both full builder permissions AND publication/approval/rollback/unpublish controls (`school.website.publish`, `approve_publication`, `rollback`, `unpublish`, `schedule_publication`).
3. **`PRINCIPAL`:** Holds `school.cms.content.review/approve`, notices/events management, and `school.website.view` / release controls where configured.

---

## 2. Implemented Platform Modules & Routes

| Module / Capability | Builder Website (`apps/web`) | Public Website (`(sites)/sites/[schoolSlug]`) | Android (`apps/mobile`) | Backend / API Contracts |
| :--- | :--- | :--- | :--- | :--- |
| **Website Overview & Setup** | `/portal/website`, `/portal/website/setup` | Resolves school host & status (`SUSPENDED` / `UNPUBLISHED` guards) | `/(leadership)/website.tsx` (`Overview`, setup checklist, `mark-mobile-reviewed`, Web Builder link) | `/api/v1/school/website/overview`, `/setup`, `/configuration` |
| **Visual Builder, Templates & Theme** | `/portal/website/builder`, `builder/[pageId]`, `templates`, `appearance` (`@arclivo/website-builder`) | Renders published JSON snapshot with theme tokens (`WebsiteRenderer` via `PublicCmsDynamicPageView`) | Read-only overview (`Open Visual Builder & Publish (Web)`) | `/api/v1/school/website/{apply-template,theme,header,footer}` |
| **Pages, Navigation & SEO** | `/portal/website/pages`, `navigation`, `seo/[[...slug]]` | Standard pages + dynamic CMS pages (`notices`, `events`, `gallery`, `careers`) + JSON-LD + `metadata` | `/(leadership)/website.tsx` (`Pages` tab listing live/draft slugs) | `/api/v1/school/website/{pages,navigation}`, `seo.service.ts` |
| **CMS Content, Notices, Events & Gallery** | `/portal/website/cms/[[...section]]` (`SchoolCmsPortalClient`) | Displays approved/published notices, events, gallery albums & disclosures | `/(leadership)/principal/website-cms.tsx` (`CMS` tab: approve notices, add/list public events) | `/api/v1/school/cms/{notices,events,gallery,profiles,content/*}` |
| **Media Studio & Public Media Serving** | `/portal/website/media` | Serves verified `PUBLIC` media only (`approvedForPublic` + verified consent) | `/(leadership)/website.tsx` (`Media` tab status directory) | `/api/v1/school/website/media`, `/api/public/website-media/[schoolId]/[assetId]` |
| **Draft Preview, Releases, Rollback & Domains** | `/portal/website/preview`, `publishing`, `versions/[[...slug]]`, `domains`, `analytics` | `/preview/website/[token]` (unindexed draft preview) | `/(leadership)/principal/website-cms.tsx` (`VERSIONS` & `ANALYTICS` tabs — release status buttons fixed in Phase 25) | `/api/v1/school/website/{preview,releases,analytics}`, `publication.service.ts` |
| **Public Intake & Enquiry Forms** | `/portal/admissions`, `/portal/cms/admission-enquiries` | Public enquiry & contact forms | `/(leadership)/admissions/enquiries.tsx` | `/api/v1/public/forms/[formKey]/submit`, `/api/v1/public/contact-inquiries` |
